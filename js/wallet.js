// wallet.js — Real MetaMask / EIP-1193 wallet connection
// Requires ethers.js v6 loaded before this file

const Wallet = {
  provider: null,
  signer: null,
  address: null,

  isInstalled() {
    return typeof window.ethereum !== 'undefined';
  },

  async connect() {
    if (!this.isInstalled()) {
      throw new Error('No wallet detected. Please install MetaMask.');
    }

    const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
    if (!accounts || accounts.length === 0) throw new Error('No accounts returned.');

    this.provider = new ethers.BrowserProvider(window.ethereum);
    this.signer = await this.provider.getSigner();
    this.address = accounts[0];

    window.ethereum.on('accountsChanged', (accs) => {
      if (accs.length === 0) { logout(); return; }
      Wallet.address = accs[0];
      S.wallet = accs[0];
      const el = document.getElementById('wallet-addr');
      if (el) el.textContent = Wallet.formatAddress(accs[0]);
    });

    window.ethereum.on('chainChanged', () => window.location.reload());

    return this.address;
  },

  formatAddress(addr) {
    if (!addr) return '';
    return addr.slice(0, 6) + '...' + addr.slice(-4);
  },

  async getChainId() {
    if (!this.provider) return null;
    const network = await this.provider.getNetwork();
    return Number(network.chainId);
  },

  disconnect() {
    this.provider = null;
    this.signer = null;
    this.address = null;
  }
};
