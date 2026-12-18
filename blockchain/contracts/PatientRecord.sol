// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract PatientRecord {
    
    struct Record {
        uint256 id;
        string patientName;
        string ipfsHash; // Hash of the encrypted medical record
        address uploadedBy;
        uint256 timestamp;
    }

    mapping(uint256 => Record) public records;
    uint256 public recordCount;

    event RecordAdded(uint256 id, string patientName, string ipfsHash, address uploadedBy, uint256 timestamp);

    function addRecord(string memory _patientName, string memory _ipfsHash) public {
        recordCount++;
        records[recordCount] = Record(recordCount, _patientName, _ipfsHash, msg.sender, block.timestamp);
        emit RecordAdded(recordCount, _patientName, _ipfsHash, msg.sender, block.timestamp);
    }

    function getRecord(uint256 _id) public view returns (uint256, string memory, string memory, address, uint256) {
        Record memory record = records[_id];
        return (record.id, record.patientName, record.ipfsHash, record.uploadedBy, record.timestamp);
    }
}
