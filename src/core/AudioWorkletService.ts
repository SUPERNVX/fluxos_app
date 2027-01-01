
const BITCRUSHER_PROCESSOR_URL = new URL('../audio-bitcrusher-processor.js', import.meta.url).href;

export class AudioWorkletService {
    private context: AudioContext;
    private isReady: boolean = false;
    private registeredModules: Set<string> = new Set();

    constructor(context: AudioContext) {
        this.context = context;
    }

    get ready(): boolean {
        return this.isReady;
    }

    async registerWorklet(): Promise<boolean> {
        if (this.isReady) return true;

        try {
            await this.registerModule('bitcrusher-processor', BITCRUSHER_PROCESSOR_URL);
            this.isReady = true;
            return true;
        } catch (error) {
            console.warn('Failed to initialize AudioWorkletService, falling back to ScriptProcessor/Native:', error);
            return false;
        }
    }

    async registerModule(name: string, url: string): Promise<void> {
        if (this.registeredModules.has(name)) return;
        await this.context.audioWorklet.addModule(url);
        this.registeredModules.add(name);
    }

    createNode(name: string, options?: AudioWorkletNodeOptions): AudioWorkletNode | null {
        if (!this.isReady) return null;

        try {
            const node = new AudioWorkletNode(this.context, name, options);
            node.onprocessorerror = (err) => {
                console.error(`AudioWorklet processor error in ${name}:`, err);
            };
            return node;
        } catch (e) {
            console.error(`Failed to create AudioWorkletNode ${name}:`, e);
            return null;
        }
    }
}
