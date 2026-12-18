import hre from "hardhat";

async function main() {
    const PatientRecord = await hre.ethers.getContractFactory("PatientRecord");
    const patientRecord = await PatientRecord.deploy();

    await patientRecord.waitForDeployment();

    console.log("PatientRecord deployed to:", await patientRecord.getAddress());
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
