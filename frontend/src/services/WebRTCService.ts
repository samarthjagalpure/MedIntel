export class WebRTCService {
    private peerConnection: RTCPeerConnection | null = null;
    private pendingCandidates: RTCIceCandidateInit[] = [];
    private localStream: MediaStream | null = null;
    private config: RTCConfiguration = {
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            ...(import.meta.env.VITE_TURN_URL ? [{ urls: import.meta.env.VITE_TURN_URL, username: import.meta.env.VITE_TURN_USERNAME, credential: import.meta.env.VITE_TURN_CREDENTIAL }] : [])
        ]
    };

    constructor(
        private onRemoteStream: (stream: MediaStream) => void,
        private onIceCandidate: (candidate: RTCIceCandidate) => void
    ) { }

    async initLocalStream(video: boolean = true, audio: boolean = true): Promise<MediaStream> {
        try {
            this.localStream = await navigator.mediaDevices.getUserMedia({ video, audio });
            return this.localStream;
        } catch (err) {
            console.error('❌ [WebRTC] Error accessing media devices:', err);
            throw err;
        }
    }

    createPeerConnection() {
        this.peerConnection = new RTCPeerConnection(this.config);

        this.peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                this.onIceCandidate(event.candidate);
            }
        };

        this.peerConnection.ontrack = (event) => {
            if (event.streams && event.streams[0]) {
                this.onRemoteStream(event.streams[0]);
            }
        };

        if (this.localStream) {
            this.localStream.getTracks().forEach(track => {
                this.peerConnection?.addTrack(track, this.localStream!);
            });
        }
    }

    async createOffer(): Promise<RTCSessionDescriptionInit> {
        if (!this.peerConnection) this.createPeerConnection();
        const offer = await this.peerConnection!.createOffer();
        await this.peerConnection!.setLocalDescription(offer);
        return offer;
    }

    async createAnswer(offer: RTCSessionDescriptionInit): Promise<RTCSessionDescriptionInit> {
        if (!this.peerConnection) this.createPeerConnection();
        await this.peerConnection!.setRemoteDescription(new RTCSessionDescription(offer));
        await this.flushCandidates();
        const answer = await this.peerConnection!.createAnswer();
        await this.peerConnection!.setLocalDescription(answer);
        return answer;
    }

    async setRemoteAnswer(answer: RTCSessionDescriptionInit) {
        if (this.peerConnection) {
            await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
            await this.flushCandidates();
        }
    }

    async addIceCandidate(candidate: RTCIceCandidateInit) {
        if (!this.peerConnection?.remoteDescription) {
            this.pendingCandidates.push(candidate);
            return;
        }
        await this.peerConnection.addIceCandidate(candidate);
    }

    private async flushCandidates() {
        const candidates = this.pendingCandidates.splice(0);
        for (const candidate of candidates) await this.addIceCandidate(candidate);
    }

    close() {
        this.pendingCandidates = [];
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => track.stop());
            this.localStream = null;
        }
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }
    }
}
