import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import User from '../models/User';
import Case from '../models/Case';
import Patient from '../models/Patient';
import AIRecommendation from '../models/AIRecommendation';
import Notification from '../models/Notification';
import AuditLog from '../models/AuditLog';
import SpecialistOpinion from '../models/SpecialistOpinion';
import bcrypt from 'bcryptjs';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/medintel';

const seedDatabase = async () => {
    try {
        console.log('🚀 Connecting to MongoDB...');
        await mongoose.connect(MONGO_URI);
        console.log('✅ Connected.');

        // 1. Create Default Admin
        const adminExists = await User.findOne({ role: 'admin' });
        if (!adminExists) {
            const hashedAdminPassword = await bcrypt.hash('admin123', 10);
            await User.create({
                username: 'admin',
                email: 'admin@medintel.com',
                password: hashedAdminPassword,
                role: 'admin'
            });
            console.log('👤 Default Admin Created (admin / admin123)');
        }

        // 2. Create Default Specialist
        const specialistExists = await User.findOne({ role: 'specialist' });
        if (!specialistExists) {
            const hashedSpecPassword = await bcrypt.hash('doctor123', 10);
            await User.create({
                username: 'Dr. Smith',
                email: 'smith@medintel.com',
                password: hashedSpecPassword,
                role: 'specialist',
                specialty: 'General Surgery'
            });
            console.log('🩺 Default Specialist Created (Dr. Smith / doctor123)');
        }

        // 3. Trigger Collection Creation for others
        // We just do a count check to ensure Mongoose initializes the collection
        await Patient.countDocuments();
        await Case.countDocuments();
        await AIRecommendation.countDocuments();
        await Notification.countDocuments();
        await AuditLog.countDocuments();
        await SpecialistOpinion.countDocuments();

        console.log('\n✨ Database Structure Initialized Successfully!');
        console.log('Check MongoDB Compass, the "medintel" database should now be visible.');

        process.exit(0);
    } catch (error) {
        console.error('❌ Error seeding database:', error);
        process.exit(1);
    }
};

seedDatabase();
