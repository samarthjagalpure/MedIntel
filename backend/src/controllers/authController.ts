import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User';
import { AuditService } from '../services/auditService';
import { AuthRequest } from '../middleware/authMiddleware';

/**
 * Auth Controller – Registration and Login with CDSS roles
 * Supports: phw, specialist, admin
 */

export const getProfile = async (req: AuthRequest, res: Response) => {
    try {
        const user = await User.findById(req.user?.userId).select('-passwordHash');
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json(user);
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
};

export const updateProfile = async (req: AuthRequest, res: Response) => {
    const { username, degree, experience, phone, address, specialty, clinicName } = req.body;
    try {
        const user = await User.findById(req.user?.userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        if (username) user.username = username;
        if (degree !== undefined) user.degree = degree;
        if (experience !== undefined) user.experience = experience;
        if (specialty !== undefined) user.specialty = specialty;
        if (clinicName !== undefined) user.clinicName = clinicName;

        // Ensure contactInfo exists
        if (!user.contactInfo) {
            user.contactInfo = { phone: '', address: '' };
        }

        if (phone !== undefined) user.contactInfo.phone = phone;
        if (address !== undefined) user.contactInfo.address = address;

        // Force mongoose to recognize nested change
        user.markModified('contactInfo');

        await user.save();

        await AuditService.logAction(user.id, 'PROFILE_UPDATE', 'User', user.id, '', req.ip || '');

        res.json(user);
    } catch (err: any) {
        console.error("Profile update error:", err);
        if (err.code === 11000) {
            return res.status(400).json({ message: 'Username is already taken' });
        }
        res.status(500).json({ message: 'Failed to update profile. Please try again later.' });
    }
};

export const deleteAccount = async (req: AuthRequest, res: Response) => {
    try {
        const user = await User.findByIdAndDelete(req.user?.userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        await AuditService.logAction(req.user?.userId || '', 'ACCOUNT_DELETE', 'User', req.user?.userId || '', '', req.ip || '');

        res.json({ message: 'Account deleted successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
};

// ... register and login functions ...

export const forgotPassword = async (req: Request, res: Response) => {
    const { email } = req.body;
    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(404).json({ message: 'User not found' });

        const token = crypto.randomBytes(20).toString('hex');
        user.resetPasswordToken = token;
        user.resetPasswordExpires = new Date(Date.now() + 3600000); // 1 hour
        await user.save();

        // In a real app, send email here. For now, return token in response (DEMO ONLY)
        console.log(`Password reset token for ${email}: ${token}`);

        res.json({ message: 'Password reset link sent to email (Demo: token returned)', token });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
};

export const resetPassword = async (req: Request, res: Response) => {
    const { token, password } = req.body;
    try {
        const user = await User.findOne({
            resetPasswordToken: token,
            resetPasswordExpires: { $gt: Date.now() }
        });

        if (!user) return res.status(400).json({ message: 'Invalid or expired token' });

        const salt = await bcrypt.genSalt(10);
        user.passwordHash = await bcrypt.hash(password, salt);
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();

        await AuditService.logAction(user.id, 'PASSWORD_RESET', 'User', user.id, '', req.ip || '');

        res.json({ message: 'Password has been reset' });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
};

export const register = async (req: Request, res: Response) => {
    const { username, email, password, role, specialty } = req.body;
    try {
        // Validate role
        const validRoles = ['phw', 'specialist', 'doctor', 'admin'];
        const userRole = validRoles.includes(role) ? role : 'phw';

        // Check for existing email or username
        let user = await User.findOne({ $or: [{ email }, { username }] });
        if (user) {
            const message = user.email === email ? 'Email already exists' : 'Username already taken';
            return res.status(400).json({ message });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        user = new User({
            username,
            email,
            passwordHash,
            role: userRole,
            specialty: (userRole === 'specialist' || userRole === 'doctor') ? (specialty || '') : '',
            isAvailable: true,
            caseloadCount: 0
        });
        await user.save();

        const payload = { userId: user.id, role: user.role };
        const token = jwt.sign(payload, process.env.JWT_SECRET || 'supersecretkey', { expiresIn: '24h' });

        // Audit
        await AuditService.logAction(user.id, 'REGISTER', 'User', user.id, `Role: ${user.role}`, req.ip || '');

        res.json({ token, user: { id: user.id, username: user.username, role: user.role, specialty: user.specialty } });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
};

export const login = async (req: Request, res: Response) => {
    const { email, password } = req.body;
    try {
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ message: 'Invalid credentials' });

        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

        const payload = { userId: user.id, role: user.role };
        const token = jwt.sign(payload, process.env.JWT_SECRET || 'supersecretkey', { expiresIn: '24h' });

        // Audit
        await AuditService.logAction(user.id, 'LOGIN', 'User', user.id, '', req.ip || '');

        res.json({ token, user: { id: user.id, username: user.username, role: user.role, specialty: user.specialty } });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server error');
    }
};
