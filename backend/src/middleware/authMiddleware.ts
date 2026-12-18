import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

/**
 * Auth & RBAC Middleware
 * authMiddleware – verifies JWT and attaches user to request
 * roleMiddleware – restricts access to specified roles
 */
export interface AuthRequest extends Request {
    user?: { userId: string; role: string };
}

/** JWT verification middleware */
export const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
    const authHeader = req.header('Authorization');

    if (!authHeader) {
        return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const token = authHeader.split(' ')[1]; // Extract token after 'Bearer'

    if (!token || token === 'null' || token === 'undefined') {
        return res.status(401).json({ message: 'Authentication required. Please log in.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecretkey') as any;
        req.user = { userId: decoded.userId, role: decoded.role };
        next();
    } catch (err: any) {
        const message = err.name === 'TokenExpiredError' ? 'Session expired. Please log in again.' : 'Invalid session. Please log in.';
        res.status(401).json({ message });
    }
};

/** Role-based access control middleware factory */
export const roleMiddleware = (...allowedRoles: string[]) => {
    return (req: AuthRequest, res: Response, next: NextFunction) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Not authenticated' });
        }
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
        }
        next();
    };
};
