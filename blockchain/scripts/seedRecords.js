import hre from "hardhat";

async function main() {
    const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS;

    if (!CONTRACT_ADDRESS) {
        console.log("Please provide the contract address via CONTRACT_ADDRESS env var.");
        return;
    }

    const PatientRecord = await hre.ethers.getContractAt("PatientRecord", CONTRACT_ADDRESS);

    console.log("🌱 Seeding blockchain with mock clinical records...");

    const mockData = [
        { name: "John Doe", hash: "QmXoypizjW3Wkn2Zpux25DPvH" },
        { name: "Jane Smith", hash: "QmYwAPJzvRycpR2RRN6ZpS5" },
        { name: "Emergency SOS", hash: "QmZ4tjPjW6Wkn2Zpux25DPvH" }
    ];

    for (const record of mockData) {
        const tx = await PatientRecord.addRecord(record.name, record.hash);
        await tx.wait();
        console.log(`✅ Added record for: ${record.name}`);
    }

    console.log("\n🚀 Seeding complete! Now run scripts/checkRecords.js to see them.");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
