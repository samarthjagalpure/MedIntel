const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

async function checkDoctors() {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/medintel');
    const User = mongoose.model('User', new mongoose.Schema({ role: String, specialty: String }));

    const count = await User.countDocuments({
        role: { $in: ['doctor', 'specialist'] },
        $or: [
            { specialty: { $regex: /general|gp|physician|family|internal|emergency/i } },
            { specialty: '' },
            { specialty: { $exists: false } }
        ]
    });

    console.log('--- SOS TARGET AUDIT ---');
    console.log('Total General Clinical Users Found:', count);

    const all = await User.find({ role: { $in: ['doctor', 'specialist'] } });
    console.log('Total Clinical Users (all specialties):', all.length);
    all.forEach(u => console.log(`- ${u.username} (${u.role}): "${u.specialty || ''}"`));

    process.exit(0);
}

checkDoctors();
