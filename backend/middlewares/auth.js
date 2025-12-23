import jwt from 'jsonwebtoken';

export function authenticate(req, res, next) {
	const authHeader = req.headers.authorization || '';
	const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
	if (!token) return res.status(401).json({ message: 'Unauthorized' });
	try {
		const decoded = jwt.verify(token, process.env.JWT_SECRET || '');
		req.user = decoded;
		return next();
	} catch (err) {
		return res.status(401).json({ message: 'Invalid token' });
	}
}

export function authorize(...allowedRoles) {
	return (req, res, next) => {
		if (!req.user || !req.user.role) return res.status(403).json({ message: 'Forbidden' });
		if (!allowedRoles.includes(req.user.role)) return res.status(403).json({ message: 'Forbidden' });
		return next();
	};
}
