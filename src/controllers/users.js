import { ObjectId } from 'mongodb';
import { getDb } from '../db/connect.js';
import { destroySession } from '../includes/auth.js';

const isValidUserId = (id) => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);

const updateUser = async (req, res, next) => {
    try {
        if (!isValidUserId(req.params.id)) {
            return res.status(400).json({ error: 'A valid user ID is required.' });
        }

        const body = req.body;
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            return res.status(400).json({ error: 'A valid request body is required.' });
        }

        const fields = Object.keys(body);
        const allowedFields = ['displayName', 'email'];

        if (fields.length === 0 || fields.some((field) => !allowedFields.includes(field))) {
            return res.status(400).json({
                error: 'Only displayName and email may be updated.'
            });
        }

        const userId = new ObjectId(req.params.id);
        const users = getDb().collection('users');
        const existingUser = await users.findOne({ _id: userId });

        if (!existingUser) {
            return res.status(404).json({ error: 'User not found.' });
        }

        const isAdmin = req.user.role === 'admin';
        const isSelf = userId.equals(req.user._id);

        if (!isAdmin && !isSelf) {
            return res.status(403).json({ error: 'You may only update your own account.' });
        }

        const updates = {};

        if (Object.hasOwn(body, 'displayName')) {
            if (typeof body.displayName !== 'string') {
                return res.status(400).json({ error: 'Display name must be a string.' });
            }

            const displayName = body.displayName.trim();
            if (!displayName || displayName.length > 100) {
                return res.status(400).json({
                    error: 'Display name must contain between 1 and 100 characters.'
                });
            }

            updates.displayName = displayName;
        }

        if (Object.hasOwn(body, 'email')) {
            if (typeof body.email !== 'string') {
                return res.status(400).json({ error: 'Email must be a string.' });
            }

            const email = body.email.trim().toLowerCase();
            if (
                email.length > 254
                || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            ) {
                return res.status(400).json({ error: 'A valid email address is required.' });
            }

            updates.email = email;
        }

        try {
            await users.updateOne({ _id: userId }, { $set: updates });
        } catch (error) {
            if (error.code === 11000) {
                return res.status(409).json({ error: 'That email address is already in use.' });
            }
            throw error;
        }

        const updatedUser = await users.findOne(
            { _id: userId },
            {
                projection: {
                    displayName: 1,
                    username: 1,
                    email: 1,
                    role: 1,
                    createdAt: 1
                }
            }
        );

        return res.json({
            message: 'User updated successfully.',
            user: updatedUser
        });
    } catch (error) {
        return next(error);
    }
};

const deleteUser = async (req, res, next) => {
    try {
        if (!isValidUserId(req.params.id)) {
            return res.status(400).json({ error: 'A valid user ID is required.' });
        }

        const userId = new ObjectId(req.params.id);
        const users = getDb().collection('users');
        const existingUser = await users.findOne({ _id: userId });

        if (!existingUser) {
            return res.status(404).json({ error: 'User not found.' });
        }

        const isAdmin = req.user.role === 'admin';
        const isSelf = userId.equals(req.user._id);

        if (!isAdmin && !isSelf) {
            return res.status(403).json({ error: 'You may only delete your own account.' });
        }

        if (isAdmin && isSelf) {
            return res.status(409).json({ error: 'Administrators cannot delete their own account.' });
        }

        if (existingUser.role === 'admin') {
            const adminCount = await users.countDocuments({ role: 'admin' });
            if (adminCount <= 1) {
                return res.status(409).json({
                    error: 'The last administrator account cannot be deleted.'
                });
            }
        }

        const result = await users.deleteOne({ _id: userId });
        if (result.deletedCount === 0) {
            return res.status(404).json({ error: 'User not found.' });
        }

        await getDb().collection('sessions').deleteMany({ userId });

        if (isSelf) {
            await destroySession(req, res);
        }

        return res.json({
            message: 'User deleted successfully.',
            loggedOut: isSelf
        });
    } catch (error) {
        return next(error);
    }
};

export { deleteUser, updateUser };
