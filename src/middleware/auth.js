export function requireAuth(req, res, next) {
  const user = req.user || req.session?.user;

  if (!user) {
    return res.redirect('/login');
  }

  req.user = user;
  return next();
}