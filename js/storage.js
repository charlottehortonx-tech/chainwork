// storage.js — localStorage persistence layer
// Swap each method body with a Supabase/Firebase call to add a real backend

const Storage = {
  PROJECTS_KEY: 'cw_projects',
  USER_PREFIX: 'cw_user_',

  DEFAULT_PROJECTS: [
    {id:1,name:'DeFi Dashboard',desc:'Build a real-time DeFi analytics dashboard',category:'Web Dev',tasks:[
      {id:101,title:'Smart Contract Integration',desc:'Connect frontend to Uniswap & Aave contracts using ethers.js',price:850,deadline:'2026-04-15',status:'open',category:'Blockchain',applicants:3,escrowFunded:true},
      {id:102,title:'UI/UX Design',desc:'Design modern dark-theme dashboard with charts and wallet overview',price:400,deadline:'2026-04-10',status:'in_progress',category:'Design',applicants:5,assignedTo:'0xAb3f...9912',escrowFunded:true},
      {id:103,title:'Backend API',desc:'REST API for price feeds and user history',price:600,deadline:'2026-04-20',status:'under_review',category:'Backend',applicants:2,escrowFunded:true,submission:'Completed the API with all endpoints. Used Node.js + Express with Redis caching. Docs included.'},
    ]},
    {id:2,name:'NFT Marketplace',desc:'Launch an NFT minting and trading platform',category:'Blockchain',tasks:[
      {id:201,title:'NFT Minting Contract',desc:'ERC-721 smart contract with royalties and lazy minting support',price:1200,deadline:'2026-05-01',status:'open',category:'Solidity',applicants:7,escrowFunded:true},
      {id:202,title:'IPFS Integration',desc:'Upload and retrieve NFT metadata from IPFS via Pinata',price:300,deadline:'2026-04-25',status:'completed',category:'Backend',applicants:4,escrowFunded:true,paidAt:'Mar 15'},
    ]}
  ],

  getProjects() {
    const raw = localStorage.getItem(this.PROJECTS_KEY);
    return raw ? JSON.parse(raw) : JSON.parse(JSON.stringify(this.DEFAULT_PROJECTS));
  },

  saveProjects(projects) {
    localStorage.setItem(this.PROJECTS_KEY, JSON.stringify(projects));
  },

  getUser(address) {
    const raw = localStorage.getItem(this.USER_PREFIX + address.toLowerCase());
    return raw ? JSON.parse(raw) : null;
  },

  saveUser(address, data) {
    localStorage.setItem(this.USER_PREFIX + address.toLowerCase(), JSON.stringify(data));
  },

  getAllUsers() {
    const users = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(this.USER_PREFIX)) {
        try {
          const data = JSON.parse(localStorage.getItem(key));
          users.push({ address: key.replace(this.USER_PREFIX, ''), ...data });
        } catch(e) {}
      }
    }
    return users;
  },

  removeUser(address) {
    localStorage.removeItem(this.USER_PREFIX + address.toLowerCase());
  },

  clearAll() {
    localStorage.removeItem(this.PROJECTS_KEY);
  }
};
