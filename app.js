/* LBS HR & PAYROLL - Google sign-in + attendance handoff */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCIigaNOEoqXYqGIYIBzg5467XwfDWRxuw',
  authDomain: 'lbs-hr-and-payroll.firebaseapp.com',
  projectId: 'lbs-hr-and-payroll',
  storageBucket: 'lbs-hr-and-payroll.firebasestorage.app',
  messagingSenderId: '63032596774',
  appId: '1:63032596774:web:3bbc15957ad17644a8c9e7',
  measurementId: 'G-HPPMKSJ28X'
};

// Replace this value after deploying AttendanceWebApp.gs as a web app.
const ATTENDANCE_WEB_APP_URL = 'PASTE_APPS_SCRIPT_WEB_APP_URL_HERE';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

const loginButton = document.getElementById('googleLoginBtn');
const loginMessage = document.getElementById('loginMessage');
const loginCard = document.querySelector('.login-card');
const attendanceTile = document.getElementById('attendanceService');
const attendanceModal = document.getElementById('attendanceModal');
const attendanceFrame = document.getElementById('attendanceFrame');

let signedInUser = null;
let frameReady = false;
let pendingToken = null;

function showMessage(message, type = 'normal') {
  loginMessage.textContent = message;
  loginMessage.style.color = type === 'error' ? '#c0392b' : type === 'success' ? '#176b42' : '#718078';
}

loginButton.addEventListener('click', async () => {
  loginButton.disabled = true;
  showMessage('Connecting to Google...');
  try {
    const result = await signInWithPopup(auth, provider);
    if (!result.user.emailVerified) throw new Error('Please use a verified Google account.');
    showMessage('Signed in successfully. You can now open staff attendance.', 'success');
  } catch (error) {
    showMessage(error.message || 'Unable to sign in.', 'error');
  } finally {
    loginButton.disabled = false;
  }
});

onAuthStateChanged(auth, user => {
  signedInUser = user;
  const old = document.getElementById('accountStatus');
  if (old) old.remove();
  if (!user) {
    loginButton.style.display = 'flex';
    return;
  }
  loginButton.style.display = 'none';
  const status = document.createElement('div');
  status.id = 'accountStatus';
  status.style.marginTop = '18px';
  const accountText = document.createElement('p');
  accountText.textContent = 'Signed in as: ' + (user.email || 'Google account');
  accountText.style.cssText = 'font-size:13px;margin-bottom:12px;overflow-wrap:anywhere;';
  const info = document.createElement('p');
  info.textContent = 'Open Check In and Check Out to scan the QR code at your campus office.';
  info.style.cssText = 'font-size:13px;line-height:1.6;color:#176b42;margin-bottom:14px;';
  const logout = document.createElement('button');
  logout.textContent = 'Sign out';
  logout.className = 'google-login-btn';
  logout.addEventListener('click', async () => {
    await closeAttendance();
    await signOut(auth);
    showMessage('You have signed out successfully.', 'success');
  });
  status.append(accountText, info, logout);
  loginCard.appendChild(status);
});

async function openAttendance() {
  if (!signedInUser) {
    showMessage('Please sign in with your school Google account first.', 'error');
    return;
  }
  if (!signedInUser.emailVerified) {
    showMessage('Please use a verified school Google account.', 'error');
    return;
  }
  if (!ATTENDANCE_WEB_APP_URL.startsWith('https://script.google.com/')) {
    showMessage('The attendance service URL has not been configured yet.', 'error');
    return;
  }
  attendanceModal.classList.add('open');
  attendanceModal.setAttribute('aria-hidden', 'false');
  if (!attendanceFrame.src) attendanceFrame.src = ATTENDANCE_WEB_APP_URL;
  try {
    pendingToken = await signedInUser.getIdToken(true);
    sendTokenWhenReady();
  } catch (e) {
    showMessage('Unable to securely connect your sign-in to attendance.', 'error');
  }
}

function sendTokenWhenReady() {
  if (!pendingToken || !attendanceFrame.contentWindow) return;
  // The iframe is the Apps Script scanner; it uses this short-lived Firebase ID token
  // only for this authenticated attendance request.
  attendanceFrame.contentWindow.postMessage({ type: 'LBSHR_AUTH', idToken: pendingToken }, '*');
}

window.addEventListener('message', event => {
  if (event.source !== attendanceFrame.contentWindow || !event.data) return;
  if (event.data.type === 'LBS_ATTENDANCE_READY') sendTokenWhenReady();
  if (event.data.type === 'LBS_ATTENDANCE_RESULT' && event.data.ok) {
    showMessage('Attendance recorded successfully.', 'success');
  }
});

attendanceFrame.addEventListener('load', () => { frameReady = true; sendTokenWhenReady(); });
attendanceTile.addEventListener('click', openAttendance);
attendanceTile.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openAttendance(); }
});
document.getElementById('closeAttendance').addEventListener('click', closeAttendance);
attendanceModal.addEventListener('click', event => { if (event.target === attendanceModal) closeAttendance(); });

async function closeAttendance() {
  attendanceModal.classList.remove('open');
  attendanceModal.setAttribute('aria-hidden', 'true');
  pendingToken = null;
}
