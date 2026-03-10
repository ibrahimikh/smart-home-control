// --- CONFIGURATION ---
let db;
let relays = {};
let lastSeenTimestamp = 0; // Stores the raw time from Firebase

// Elements
const loading = document.getElementById('loading');
const configSection = document.getElementById('configSection');
const relaysSection = document.getElementById('relaysSection');
const connectionStatus = document.getElementById('connectionStatus');
const lastSeenElement = document.getElementById('lastSeen'); 

// --- STARTUP ---
window.onload = function() {
    const savedConfig = localStorage.getItem('firebaseConfig');
    
    // Check if user has saved credentials
    if (savedConfig) {
        const { apiKey, databaseURL } = JSON.parse(savedConfig);
        initializeFirebase(apiKey, databaseURL);
    } else {
        loading.style.display = 'none';
        configSection.style.display = 'block';
    }

    // Start the "Heartbeat" checker (Runs every 1 second)
    setInterval(updateHeartbeatUI, 1000);
};

// --- CONNECT ---
function initializeFirebase(apiKey, databaseURL) {
    if (!firebase.apps.length) {
        firebase.initializeApp({ apiKey, databaseURL });
    } else {
        firebase.app().delete().then(() => firebase.initializeApp({ apiKey, databaseURL }));
    }
    
    db = firebase.database();
    
    configSection.style.display = 'none';
    relaysSection.style.display = 'grid'; 
    startListener();
}

// --- LISTEN FOR DATA ---
function startListener() {
    // 1. Listen for Relay Changes
    db.ref('relays').on('value', (snapshot) => {
        relays = snapshot.val() || {};
        renderRelays();
        loading.style.display = 'none';
    });

    // 2. Listen for Heartbeat (Timestamp)
    db.ref('status/last_seen').on('value', (snapshot) => {
        if(snapshot.exists()) {
            lastSeenTimestamp = snapshot.val();
            // Immediate update when data comes in
            updateHeartbeatUI();
        }
    });
}

// --- RENDER DYNAMIC BUTTONS ---
function renderRelays() {
    relaysSection.innerHTML = '';
    
    if (Object.keys(relays).length === 0) {
        relaysSection.innerHTML = `<div style="text-align:center; grid-column: span 2; color:#86868b;">Waiting for Arduino...</div>`;
        return;
    }

    // Sort Keys (Relay1, Relay2...)
    const sortedKeys = Object.keys(relays).sort((a, b) => a.localeCompare(b, undefined, {numeric: true}));

    sortedKeys.forEach(key => {
        const isOn = relays[key];
        
        // Create Card
        const card = document.createElement('div');
        card.className = `device-card ${isOn ? 'active' : ''}`;
        
        card.innerHTML = `
            <div class="device-info">
                <div class="icon-box" style="background: ${isOn ? '#fff' : 'rgba(255,255,255,0.1)'}; color: ${isOn ? '#34c759' : '#fff'}">
                    <i class="fas fa-${isOn ? 'lightbulb' : 'power-off'}"></i>
                </div>
                <div class="text-group">
                    <div class="device-name">${key}</div>
                    <div class="device-status">${isOn ? 'On' : 'Off'}</div>
                </div>
            </div>
            <label class="switch">
                <input type="checkbox" onchange="toggleRelay('${key}', this.checked)" ${isOn ? 'checked' : ''}>
                <span class="slider"></span>
            </label>
        `;
        relaysSection.appendChild(card);
    });
}

function toggleRelay(key, state) {
    db.ref(`relays/${key}`).set(state);
}

// --- NEW: HEARTBEAT & LAST SEEN LOGIC ---
function updateHeartbeatUI() {
    if (!lastSeenTimestamp) return;

    const currentTime = Date.now();
    const diffSeconds = Math.floor((currentTime - lastSeenTimestamp) / 1000);
    const dotElement = document.querySelector('.dot');

    // 1. ONLINE (Less than 15 seconds ago)
    if (diffSeconds < 15) {
        connectionStatus.innerHTML = '<span class="dot"></span> System Online';
        connectionStatus.style.color = "#34c759"; // Green Text
        if(dotElement) dotElement.style.backgroundColor = "#34c759"; // Green Dot
        
        // ✅ HIDE Last Seen Text when Online
        lastSeenElement.style.display = "none"; 
        lastSeenElement.innerText = ""; 

        relaysSection.style.opacity = "1";
        relaysSection.style.pointerEvents = "auto";
    } 
    // 2. OFFLINE / SLOW (More than 15 seconds)
    else {
        // ✅ SHOW Last Seen Text only when Offline
        lastSeenElement.style.display = "block";

        if (diffSeconds < 60) {
            // Just lost connection (Orange)
            connectionStatus.innerHTML = '<span class="dot"></span> Connection Lost';
            connectionStatus.style.color = "orange";
            if(dotElement) dotElement.style.backgroundColor = "orange";

            lastSeenElement.innerText = `Last seen: ${diffSeconds} sec ago`;
            lastSeenElement.style.color = "orange";
        } else {
            // Fully Offline (Red)
            connectionStatus.innerHTML = '<span class="dot"></span> System Offline';
            connectionStatus.style.color = "#ff3b30"; 
            if(dotElement) dotElement.style.backgroundColor = "#ff3b30"; 

            const minutes = Math.floor(diffSeconds / 60);
            lastSeenElement.innerText = `Offline (Seen ${minutes} min ago)`;
            lastSeenElement.style.color = "#ff3b30"; 
        }

        // Disable controls
        relaysSection.style.opacity = "0.5";
        relaysSection.style.pointerEvents = "none";
    }
}

// --- SAVE CREDENTIALS ---
// Handle the main login form
if(document.getElementById('configForm')) {
    document.getElementById('configForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const key = document.getElementById('apiKey').value;
        const url = document.getElementById('databaseURL').value;
        saveConfig(key, url);
    });
}

// Handle the settings modal form
if(document.getElementById('credentialsForm')) {
    document.getElementById('credentialsForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const key = document.getElementById('newApiKey').value;
        const url = document.getElementById('newDatabaseURL').value;
        saveConfig(key, url);
    });
}

function saveConfig(key, url) {
    if(key && url) {
        localStorage.setItem('firebaseConfig', JSON.stringify({ apiKey: key, databaseURL: url }));
        location.reload();
    } else {
        alert("Please enter valid details!");
    }
}

function showCredentialsModal() { 
    document.getElementById('credentialsModal').style.display = 'flex'; 
}

function closeCredentialsModal() { 
    document.getElementById('credentialsModal').style.display = 'none'; 
}