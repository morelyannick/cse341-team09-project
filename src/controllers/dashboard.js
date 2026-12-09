import { getDb } from '../db/connect.js';
import { dashboardPathFor } from '../includes/auth.js';
import { ObjectId } from 'mongodb';


const userDashboard = (req, res) => {
    if (req.user.role === 'admin') {
        return res.redirect(dashboardPathFor(req.user));
    }
    return res.render('dashboard/user', { title: 'Your Dashboard' });
};


const adminDashboard = (req, res) => res.render('dashboard/admin', { title: 'Admin Dashboard' });


const userBookingsApi = async (req, res, next) => {
    try {
        const escapedEmail = req.user.email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const bookings = await getDb().collection('confirmations').find({
            'passengers.email': { $regex: `^${escapedEmail}$`, $options: 'i' }
        }).toArray();
        return res.json({ bookings });
    } catch (error) {
        return next(error);
    }
};


const userAdminApi = async (req, res, next) => {
    const pageParam = req.query.page ?? '1';
    if (typeof pageParam !== 'string' || !/^[1-9]\d*$/.test(pageParam)) {
        return res.status(400).json({ error: 'Page must be a positive integer.' });
    }

    const page = Number(pageParam);
    if (!Number.isSafeInteger(page)) {
        return res.status(400).json({ error: 'Page must be a positive integer.' });
    }

    const role = req.query.role ?? 'all';
    if (typeof role !== 'string' || !['all', 'admin', 'user'].includes(role)) {
        return res.status(400).json({ error: 'Role must be all, admin, or user.' });
    }

    const searchParam = req.query.search ?? '';
    if (typeof searchParam !== 'string' || searchParam.length > 100) {
        return res.status(400).json({ error: 'Search must be a string of 100 characters or fewer.' });
    }

    const search = searchParam.trim();
    const limit = 10;
    const filter = {};
    if (role !== 'all') {
        filter.role = role;
    }
    if (search) {
        const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.$or = ['displayName', 'username', 'email'].map((field) => ({
            [field]: { $regex: escapedSearch, $options: 'i' }
        }));
    }

    try {
        const users = getDb().collection('users');
        const [totalItems, data] = await Promise.all([
            users.countDocuments(filter),
            users.find(filter, {
                projection: { displayName: 1, username: 1, email: 1, role: 1, createdAt: 1 }
            })
                .collation({ locale: 'en', strength: 2 })
                .sort({ displayName: 1, _id: 1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .toArray()
        ]);

        return res.json({
            metadata: {
                page,
                limit,
                totalItems,
                totalPages: Math.ceil(totalItems / limit),
                role,
                search
            },
            data
        });
    } catch (error) {
        return next(error);
    }
};

const userAdminApiById = async (req, res, next) => {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid user ID.' });
    }

    try {
        const user = await getDb().collection('users').findOne(
            { _id: new ObjectId(id) },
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

        if (!user) {
            return res.status(404).json({ error: 'User not found.' });
        }

        return res.json({ data: user });
    } catch (error) {
        return next(error);
    }
};


const bookingAdminPage = (req, res) => res.render('dashboard/booking-admin', { title: 'Booking Admin' });
const userAdminPage = (req, res) => res.render('dashboard/user-admin', { title: 'User Admin' });


export {
    adminDashboard,
    bookingAdminPage,
    userAdminApi,
    userAdminApiById,
    userAdminPage,
    userBookingsApi,
    userDashboard
};