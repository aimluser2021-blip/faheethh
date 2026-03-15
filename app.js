const state = {
  user: null,
  users: [],
  drivers: [
    { id: 1, name: "Rahul", phone: "9876543210", vehicleType: "car", vehicleNumber: "KA01AB1234", rating: 4.9, available: true, earnings: 0 },
    { id: 2, name: "Anita", phone: "9123456780", vehicleType: "van", vehicleNumber: "KA05CD5678", rating: 4.7, available: true, earnings: 0 },
    { id: 3, name: "Sameer", phone: "9988776655", vehicleType: "car", vehicleNumber: "KA02EF9999", rating: 4.8, available: true, earnings: 0 }
  ],
  bookings: [],
  selectedDriver: null,
  nextBookingId: 1
};

const find = id => document.getElementById(id);
const loginView = find("loginView");
const appView = find("appView");
const otpArea = find("otpArea");
const roleSelect = find("roleSelect");
const topBadge = find("topBadge");
const driverListElm = find("driverList");
const liveDriversElm = find("liveDrivers");
const driverRequests = find("driverRequests");
const driverEarnings = find("driverEarnings");
const selectedDriverElm = find("selectedDriver");
const bookingSection = find("bookingSection");
const mapMode = find("mapMode");
let map, pickupMarker, dropMarker, liveDriversLayer;
const confirmSection = find("confirmSection");
const confirmMessage = find("confirmMessage");
const historyList = find("historyList");
const adminDrivers = find("adminDrivers");
const adminUsers = find("adminUsers");
const adminBookings = find("adminBookings");
const earnings = find("earnings");
const profileStatus = find("profileStatus");

const setBadge = msg => {topBadge.textContent = msg; topBadge.classList.remove("hidden"); setTimeout(()=>topBadge.classList.add("hidden"),2200)};

function renderTabs() {
  document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
      const role = state.user?.role;
      if(btn.dataset.view === 'admin' && role !== 'admin'){
        setBadge('Admin panel available for admin only.');
        return;
      }
      if(btn.dataset.view === 'driverPanel' && role !== 'driver'){
        setBadge('Driver panel available for drivers only.');
        return;
      }
      document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));
      btn.classList.add("active");
      document.querySelectorAll(".panel").forEach(p=>p.classList.remove("active"));
      find(btn.dataset.view).classList.add("active");
    });
  });
}

function formatCurrency(v){return Number(v).toFixed(0);} 
function formatTo12Hour(dateString){
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return dateString;
  const options = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true };
  return d.toLocaleString('en-US', options);
}
function updateAdminPanel(){
  adminDrivers.innerHTML = state.drivers.map(d=>`<div class="driverCard"><b>${d.name}</b> (${d.vehicleType}) ${d.available?"🟢":"🔴"}</div>`).join("") || "No drivers";
  adminUsers.innerHTML = state.users.map(u=>`<div class="driverCard"><b>${u.name||'User'}</b> ${u.phone}</div>`).join("") || "No users";
  adminBookings.innerHTML = state.bookings.map(b=>`<div class="driverCard">#${b.id} ${b.pickup} → ${b.drop} <br/>${b.driver.name} [${b.status}]</div>`).join("") || "No bookings yet";
  earnings.textContent = formatCurrency(state.drivers.reduce((s,d)=>s+d.earnings,0));
}

function renderLiveDrivers(){
  liveDriversElm.innerHTML = state.drivers.map(d=>`<div class="driverCard"><b>${d.name}</b> ${d.vehicleType} • ${d.vehicleNumber} • ⭐ ${d.rating} <br/>${d.available?"Available":"Busy"}</div>`).join("");
  updateLiveDriverMarkers();
}

function driverRequestList(){
  const pending = state.bookings.filter(b=>b.status==="Pending");
  if(pending.length===0){driverRequests.innerHTML='No active requests.'; return;}
  driverRequests.innerHTML = pending.map(b=>{
    return `<div class="driverCard"><b>Request #${b.id}</b> ${b.pickup} → ${b.drop} at ${formatTo12Hour(b.date)}<br/>Customer: ${b.user.phone}<br/><button class="btn small" onclick="acceptRequest(${b.id})">Accept</button> <button class="btn small secondary" onclick="rejectRequest(${b.id})">Reject</button></div>`;
  }).join("");
}

function updateDriverEarnings(){
  const total = state.drivers.reduce((s,d)=>s+d.earnings,0);
  driverEarnings.innerHTML = `Today earnings: Rs ${formatCurrency(total)}`;
}

function renderHistory() {
  historyList.innerHTML = state.bookings.length ? state.bookings.slice().reverse().map(b=>`<div class="driverCard"><b>${b.driver.name}</b> ${b.pickup} → ${b.drop}<br/>${formatTo12Hour(b.date)} • ${b.km || '0'} km • Rs ${b.amount} • ${b.status}</div>`).join("") : "No bookings yet.";
}

function readProfile(){
  const name = localStorage.getItem("user_name") || "";
  const address = localStorage.getItem("user_address") || "";
  find("nameInput").value = name;
  find("savedAddress").value = address;
}

function initMap(){
  if(!document.getElementById('map')) return;
  map = L.map('map').setView([12.9716,77.5946], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);
  map.on('click', e => {
    const mode = mapMode.value;
    const coords = `${e.latlng.lat.toFixed(5)},${e.latlng.lng.toFixed(5)}`;
    if(mode === 'pickup'){
      find('pickup').value = `Map location`;
      find('pickupCoords').value = coords;
      if(pickupMarker) map.removeLayer(pickupMarker);
      pickupMarker = L.marker(e.latlng, {title:'Pickup', icon: L.icon({iconUrl:'https://cdn-icons-png.flaticon.com/512/684/684908.png', iconSize:[24,24]})}).addTo(map).bindPopup('Pickup').openPopup();
    } else {
      find('drop').value = `Map location`;
      find('dropCoords').value = coords;
      if(dropMarker) map.removeLayer(dropMarker);
      dropMarker = L.marker(e.latlng, {title:'Drop', icon: L.icon({iconUrl:'https://cdn-icons-png.flaticon.com/512/684/684908.png', iconSize:[24,24]})}).addTo(map).bindPopup('Drop').openPopup();
    }
  });
  liveDriversLayer = L.layerGroup().addTo(map);
  updateLiveDriverMarkers();
}

function updateLiveDriverMarkers(){
  if(!map || !liveDriversLayer) return;
  liveDriversLayer.clearLayers();
  state.drivers.forEach((d, idx)=>{
    const lat = 12.97 + (idx*0.005);
    const lon = 77.59 + (idx*0.006);
    const marker = L.marker([lat, lon], {
      title: `${d.name} (${d.vehicleType})`,
      icon: L.icon({
        iconUrl: d.available ? 'https://cdn-icons-png.flaticon.com/512/684/684908.png' : 'https://cdn-icons-png.flaticon.com/512/565/565547.png',
        iconSize:[24,24]
      })
    }).addTo(liveDriversLayer);
    marker.bindPopup(`<b>${d.name}</b><br/>${d.vehicleType}<br/>${d.vehicleNumber}<br/>${d.available?'<span style="color:green">Available</span>':'<span style="color:red">Busy</span>'}`);
  });
}

function renderDriversList(drivers){
  if(drivers.length===0){driverListElm.textContent="No drivers found near pickup";return;}
  driverListElm.innerHTML = drivers.map(d=>{
    return `<div class="driverCard"><b>${d.name}</b> • ${d.vehicleType} • ${d.vehicleNumber}<br/>Phone: ${d.phone} • ⭐${d.rating}<br/><button class="btn small" data-id="${d.id}" onclick="selectDriver(${d.id})">Select Driver</button></div>`;
  }).join("");
}

window.selectDriver = function(id){
  state.selectedDriver = state.drivers.find(d=>d.id===id);
  selectedDriverElm.innerHTML = `<div class="driverCard"><b>${state.selectedDriver.name}</b><br/>${state.selectedDriver.vehicleType} - ${state.selectedDriver.vehicleNumber}<br/>Phone: ${state.selectedDriver.phone}<br/>Rating: ${state.selectedDriver.rating}</div>`;
  bookingSection.classList.remove("hidden");
  confirmSection.classList.add("hidden");
};

window.acceptRequest = function(id){
  const booking = state.bookings.find(b=>b.id===id);
  if(!booking) return;
  booking.status = "Confirmed";
  const driver = state.drivers.find(d=>d.id===booking.driver.id);
  if(driver){ driver.earnings += booking.amount; driver.available=false; }
  setBadge(`Booking #${id} accepted.`);
  renderHistory(); updateAdminPanel(); driverRequestList(); updateDriverEarnings(); renderLiveDrivers();
};
window.rejectRequest = function(id){
  const booking = state.bookings.find(b=>b.id===id);
  if(!booking) return;
  booking.status = "Rejected";
  setBadge(`Booking #${id} rejected.`);
  driverRequestList(); renderHistory(); updateAdminPanel();
};

function parseCoords(s){
  if(!s) return null;
  const parts = s.split(",").map(p=>parseFloat(p.trim()));
  if(parts.length!==2 || parts.some(n=>Number.isNaN(n))) return null;
  return {lat: parts[0], lon: parts[1]};
}
function distanceKm(a,b){
  if(!a||!b) return null;
  const toRad = x => x*Math.PI/180;
  const R=6371;
  const dLat=toRad(b.lat-a.lat);
  const dLon=toRad(b.lon-a.lon);
  const lat1=toRad(a.lat), lat2=toRad(b.lat);
  const h=Math.sin(dLat/2)**2 + Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLon/2)**2;
  return R*2*Math.atan2(Math.sqrt(h), Math.sqrt(1-h));
}
function initListeners(){
  find("sendOtpBtn").addEventListener("click",()=>{
    const ph = find("phoneInput").value.trim();
    if(!/^[0-9]{10}$/.test(ph)){alert("Enter valid mobile number.");return;}
    otpArea.classList.remove("hidden");
    setBadge("OTP sent (demo). Use 123456 to verify.");
  });

  find("verifyOtpBtn").addEventListener("click",()=>{
    const otp = find("otpInput").value.trim();
    if(otp.length<4){alert("Enter OTP");return;}
    const phone = find("phoneInput").value.trim();
    const role = find("roleSelect").value;
    state.user = { phone, name:"", addresses:[], role };
    state.users.push(state.user);
    loginView.classList.add("hidden");
    appView.classList.remove("hidden");
    setBadge(`Welcome, ${role.toUpperCase()}!`);
    renderLiveDrivers();
    renderHistory();
    updateAdminPanel();
    readProfile();
    driverRequestList();
    updateDriverEarnings();
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(t=>t.style.display = 'none');
    if(role === 'customer'){
      document.querySelector('[data-view="home"]').style.display='inline-flex';
      document.querySelector('[data-view="profile"]').style.display='inline-flex';
      document.querySelector('[data-view="history"]').style.display='inline-flex';
      document.querySelector('[data-view="drivers"]').style.display='inline-flex';
      document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
      document.querySelector('[data-view="home"]').classList.add('active');
      document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
      find('home').classList.add('active');
    } else if(role === 'driver'){
      document.querySelector('[data-view="driverPanel"]').style.display='inline-flex';
      document.querySelector('[data-view="profile"]').style.display='inline-flex';
      document.querySelector('[data-view="history"]').style.display='inline-flex';
      document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
      document.querySelector('[data-view="driverPanel"]').classList.add('active');
      document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
      find('driverPanel').classList.add('active');
    } else if(role === 'admin'){
      document.querySelector('[data-view="admin"]').style.display='inline-flex';
      document.querySelector('[data-view="profile"]').style.display='inline-flex';
      document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
      document.querySelector('[data-view="admin"]').classList.add('active');
      document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
      find('admin').classList.add('active');
    }
  });

  find("findDriversBtn").addEventListener("click", ()=> {
    if(state.user?.role !== 'customer'){alert("Driver/Admin cannot search as customer.");return;}
    const pickup = find("pickup").value.trim();
    const drop = find("drop").value.trim();
    const date = find("rideDate").value;
    if(!pickup||!drop||!date){alert("Fill pickup, drop, date/time.");return;}
    const vehicleType = find("vehicleType").value;
    const near = state.drivers.filter(d=>d.available && (vehicleType==="all"||d.vehicleType===vehicleType));
    renderDriversList(near);
  });

  find("bookDriverBtn").addEventListener("click", ()=>{
    if(state.user?.role !== 'customer'){alert("Only customers can book trips.");return;}
    if(!state.selectedDriver){alert("Pick a driver first.");return;}
    const pickup = find("pickup").value.trim();
    const drop = find("drop").value.trim();
    const datetime = find("rideDate").value;
    const payment = find("paymentMethod").value === "upi" ? "UPI" : "Cash";
    if(!pickup||!drop||!datetime){alert("Enter pickup/drop/date.");return;}
    const pickupC = parseCoords(find("pickupCoords").value.trim());
    const dropC = parseCoords(find("dropCoords").value.trim());
    let km = distanceKm(pickupC, dropC);
    if(!km || km <= 0) km = 10;
    const amount = Math.round(km * 20);
    const booking = { id: state.nextBookingId++, pickup, drop, date: datetime, pickupC, dropC, km: km.toFixed(1), driver: {...state.selectedDriver}, user: {...state.user}, payment, status: "Pending", amount };
    state.bookings.push(booking);
    renderHistory();
    updateAdminPanel();
    driverRequestList();
    confirmMessage.innerHTML = `<p>Booking #${booking.id} requested with ${booking.driver.name}. Trip: ${pickup} to ${drop} at ${formatTo12Hour(datetime)}. Distance: ${booking.km} km, fare: Rs ${booking.amount}. Payment: ${payment}. SMS invoice will be sent when driver accepts.</p>`;
    bookingSection.classList.add("hidden");
    confirmSection.classList.remove("hidden");
    setBadge("Booking request created! Driver notification sent.");
  });

  find("okConfirmBtn").addEventListener("click", ()=>{confirmSection.classList.add("hidden");});

  find("driverRegisterBtn").addEventListener("click", ()=>{
    const name = find("driverName").value.trim();
    const phone = find("driverPhone").value.trim();
    const vehicleType = find("driverVehicleType").value;
    const vehicleNumber = find("driverVehicleNumber").value.trim();
    if(!name||!phone||!vehicleNumber){alert("Fill driver details.");return;}
    const id = state.drivers.length + 1;
    state.drivers.push({ id, name, phone, vehicleType, vehicleNumber, rating: 4.8, available: true, earnings: 0 });
    setBadge("Driver registered. Waiting for rider requests.");
    renderLiveDrivers();
    updateAdminPanel();
    driverRequestList();
    updateDriverEarnings();
  });

  find("saveProfileBtn").addEventListener("click", ()=>{
    const name = find("nameInput").value.trim(); const address = find("savedAddress").value.trim();
    if(!state.user){return;}
    state.user.name = name || "City Rider";
    state.user.addresses = [address].filter(Boolean);
    localStorage.setItem("user_name", state.user.name);
    localStorage.setItem("user_address", address);
    profileStatus.textContent = "Profile saved.";
    setTimeout(()=>profileStatus.textContent="",1600);
  });

  find("addDemoDriver").addEventListener("click", ()=>{
    const id = state.drivers.length+1;
    state.drivers.push({id,name:`Driver ${id}`,phone:`90000000${id}`,vehicleType:id%2?"car":"van",vehicleNumber:`KA03XX${1000+id}`,rating:4.5 + (id%4)*0.1,available:true,earnings:0});
    renderLiveDrivers(); updateAdminPanel();
  });

  find("purgeData").addEventListener("click", ()=>{
    state.drivers.forEach(d=>d.available=true); state.bookings=[]; state.nextBookingId = 1; state.drivers.forEach(d=>d.earnings=0); renderLiveDrivers(); renderHistory(); updateAdminPanel(); setBadge("Demo data reset.");
  });
}

function init() {
  renderTabs(); initListeners();
  initMap();
  renderLiveDrivers(); renderHistory(); updateAdminPanel();
  driverRequestList(); updateDriverEarnings();
}

init();
