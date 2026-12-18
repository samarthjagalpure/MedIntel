import hre from "hardhat";

async function main() {
    const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS || "PASTE_YOUR_CONTRACT_ADDRESS_HERE";

    if (CONTRACT_ADDRESS === "PASTE_YOUR_CONTRACT_ADDRESS_HERE") {
        console.log("Please provide the contract address via CONTRACT_ADDRESS env var or by editing this script.");
        return;
    }

    const PatientRecord = await hre.ethers.getContractAt("PatientRecord", CONTRACT_ADDRESS);
    const count = await PatientRecord.recordCount();

    console.log(`Total Records: ${count}`);
    console.log("----------------------------");

    for (let i = 1; i <= count; i++) {
        const record = await PatientRecord.getRecord(i);
        console.log(`ID: ${record[0]}`);
        console.log(`Patient: ${record[1]}`);
        console.log(`IPFS Hash: ${record[2]}`);
        console.log(`Uploaded By: ${record[3]}`);
        console.log(`Timestamp: ${new Date(Number(record[4]) * 1000).toLocaleString()}`);
        console.log("----------------------------");
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
