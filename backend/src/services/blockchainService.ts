import { ethers } from 'ethers';
import dotenv from 'dotenv';
dotenv.config();

/**
 * Blockchain Service - Handles real-time synchronization of clinical records to Ethereum
 */
export class BlockchainService {
    private static provider: ethers.JsonRpcProvider;
    private static wallet: ethers.Wallet;
    private static contract: ethers.Contract;

    private static ABI = [
        "function addRecord(string memory _patientName, string memory _ipfsHash) public",
        "function recordCount() public view returns (uint256)",
        "function getRecord(uint256 _id) public view returns (uint256, string memory, string memory, address, uint256)"
    ];

    private static isInitialized = false;

    private static init() {
        if (this.isInitialized) return true;

        const RPC_URL = "http://127.0.0.1:8545";
        const CONTRACT_ADDRESS = process.env.BLOCKCHAIN_CONTRACT_ADDRESS;
        const PRIVATE_KEY = process.env.BLOCKCHAIN_PRIVATE_KEY || "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"; // Hardhat #0

        if (!CONTRACT_ADDRESS) {
            console.warn("⚠️ [BlockchainService] BLOCKCHAIN_CONTRACT_ADDRESS not set. Blockchain sync disabled.");
            return false;
        }

        try {
            this.provider = new ethers.JsonRpcProvider(RPC_URL);
            this.wallet = new ethers.Wallet(PRIVATE_KEY, this.provider);
            this.contract = new ethers.Contract(CONTRACT_ADDRESS, this.ABI, this.wallet);
            this.isInitialized = true;
            console.log("✅ [BlockchainService] Initialized at", CONTRACT_ADDRESS);
            return true;
        } catch (error) {
            console.error("❌ [BlockchainService] Initialization failed:", error);
            return false;
        }
    }

    /**
     * Records a clinical action/record on the blockchain
     */
    static async syncRecord(patientName: string, dataHash: string) {
        if (!this.init()) return null;

        try {
            console.log(`📡 [Blockchain] Syncing record for ${patientName}...`);
            const tx = await this.contract.addRecord(patientName, dataHash);
            const receipt = await tx.wait();
            console.log(`✅ [Blockchain] Synced! Tx: ${receipt.hash}`);
            return receipt.hash;
        } catch (error) {
            console.error("❌ [BlockchainService] Sync failed:", error);
            return null;
        }
    }
}
