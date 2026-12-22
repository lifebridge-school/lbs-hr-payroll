
/* ==========================================
   LBS HR & PAYROLL
   Firebase Authentication & Staff Dashboard
========================================== */

import { initializeApp } from
  "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut
} from
  "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  setDoc,
  serverTimestamp
} from
  "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

/* ==========================================
   FIREBASE CONFIGURATION
========================================== */

const firebaseConfig = {
  apiKey: "AIzaSyCIigaNOEoqXYqGIYIBzg5467XwfDWRxuw",
  authDomain: "lbs-hr-and-payroll.firebaseapp.com",
  projectId: "lbs-hr-and-payroll",
  storageBucket: "lbs-hr-and-payroll.firebasestorage.app",
  messagingSenderId: "63032596774",
  appId: "1:63032596774:web:3bbc15957ad17644a8c9e7",
  measurementId: "G-HPPMKSJ28X"
};

/* ==========================================
   INITIALIZE FIREBASE
========================================== */

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const provider = new GoogleAuthProvider();

provider.setCustomParameters({
  prompt: "select_account"
});

/* ==========================================
   ROLE LABELS
========================================== */

const roleLabels = {
  superAdmin: "Super Admin",
  brandManager: "Brand Manager",
  teacher: "Teacher",
  receptionist: "Receptionist"
};

/* ==========================================
   APPROVED RECEPTIONISTS
========================================== */

const approvedReceptionists = {
  "LBST096": "nuth7658@gmail.com",
  "LBST049": "phanbopha5@gmail.com",
  "LBST077": "chiva8890@gmail.com",
  "LBST080": "sreyjaneyong@gmail.com"
};

function isApprovedReceptionist(staffId, email) {
  return approvedReceptionists[staffId] ===
    email.toLowerCase();
}

/* ==========================================
   PAGE ELEMENTS
========================================== */

const loginView =
  document.getElementById("loginView");

const dashboardView =
  document.getElementById("dashboardView");

const loginButton =
  document.getElementById("googleLoginBtn");

const loginMessage =
  document.getElementById("loginMessage");

const staffNameElement =
  document.getElementById("staffName");

const staffRoleElement =
  document.getElementById("staffRole");

const signOutButton =
  document.getElementById("signOutBtn");

const profileButton =
  document.getElementById("profileButton");

const profileMenu =
  document.getElementById("profileMenu");

const profileNameElement =
  document.getElementById("profileName");

const profileRoleElement =
  document.getElementById("profileRole");

const signedInEmailElement =
  document.getElementById("signedInEmail");

const greetingTextElement =
  document.getElementById("dashboardGreeting");

const loginGreetingTextElement =
  document.getElementById("loginGreetingText");

const managementSection =
  document.getElementById("managementSection");

const managementServices =
  document.getElementById("managementServices");

/* Payslip tile: activate the existing dashboard item. */
const payslipTile = document.querySelector('[data-service="payslip"]');
if (payslipTile) {
  payslipTile.disabled = false;
  payslipTile.removeAttribute("disabled");
  payslipTile.classList.remove("coming-soon");
  payslipTile.removeAttribute("aria-disabled");
  payslipTile.tabIndex = 0;
  payslipTile.style.cursor = "pointer";
  payslipTile.querySelector(".coming-soon-label")?.remove();
}


/* ==========================================
   MESSAGE HELPER
========================================== */

function showMessage(message, type = "normal") {

  loginMessage.textContent = message;

  loginMessage.style.color =
    type === "error" ? "#c0392b" :
    type === "success" ? "#176b42" :
    "#718078";
}

/* ==========================================
   VIEW MANAGEMENT
========================================== */

function showLoginView() {

  loginView.hidden = false;
  dashboardView.hidden = true;

  loginButton.style.display = "flex";
  loginButton.disabled = false;

}

function showDashboardView() {

  loginView.hidden = true;
  dashboardView.hidden = false;

}

/* ==========================================
   SIGN OUT HELPER
========================================== */

async function denyAccess(message) {

  showLoginView();
  showMessage(message, "error");

  try {
    await signOut(auth);
  } catch (error) {
    console.error("Sign-out error:", error);
  }

}

/* ==========================================
   FIND ACTIVE STAFF
========================================== */

async function findActiveStaff(email) {

  const staffQuery = query(
    collection(db, "staff"),
    where("email", "==", email),
    where("status", "==", "Active"),
    where("active", "==", true)
  );

  const result = await getDocs(staffQuery);

  if (result.empty) {
    return null;
  }

  if (result.size !== 1) {
    throw new Error(
      "Multiple staff records use this email address."
    );
  }

  const staffDoc = result.docs[0];

  return {
    staffId: staffDoc.id,
    ...staffDoc.data()
  };
}

/* ==========================================
   VERIFY ACCOUNT AND STAFF ACCESS
========================================== */

async function verifyUserAccess(user) {

  if (!user.email || !user.emailVerified) {
    throw new Error(
      "Please use a verified Google email address."
    );
  }

  const email = user.email.toLowerCase();

  const userRef = doc(db, "users", user.uid);

  const userSnapshot = await getDoc(userRef);

  /* EXISTING ACCOUNT */

  if (userSnapshot.exists()) {

    const account = userSnapshot.data();

    if (
      account.email?.toLowerCase() !== email ||
      account.active !== true
    ) {
      throw new Error(
        "Your account is inactive or unauthorized. Please contact an LBS administrator."
      );
    }

    /* SUPER ADMIN AND BRAND MANAGER */

    if (
      account.role === "superAdmin" ||
      account.role === "brandManager"
    ) {
      return account;
    }

    /* TEACHER AND RECEPTIONIST */

    if (
      account.role === "teacher" ||
      account.role === "receptionist"
    ) {

      const staff = await findActiveStaff(email);

      if (
        !staff ||
        staff.staffId !== account.staffId
      ) {
        throw new Error(
          "Your staff status is not Active. Please contact an LBS administrator."
        );
      }

      if (
        account.role === "receptionist" &&
        !isApprovedReceptionist(staff.staffId, email)
      ) {
        throw new Error(
          "Your Receptionist account is not authorized. Please contact an LBS administrator."
        );
      }

      return {
        ...account,
        name: staff.name
      };
    }

    throw new Error(
      "Your account does not have an authorized LBS role."
    );
  }

  /* ==========================================
     NEW STAFF REGISTRATION
  ========================================== */

  const staff = await findActiveStaff(email);

  if (!staff) {
    throw new Error(
      "Your email was not found in the active LBS staff directory. Please contact an administrator."
    );
  }

  /* DETERMINE ROLE */

  const role = isApprovedReceptionist(
    staff.staffId,
    email
  )
    ? "receptionist"
    : "teacher";

  /* CREATE ACCOUNT */

  const newAccount = {
    email: user.email,
    role: role,
    active: true,
    staffId: staff.staffId,
    createdAt: serverTimestamp()
  };

  await setDoc(userRef, newAccount);

  return {
    ...newAccount,
    name: staff.name
  };
}

/* ==========================================
   DISPLAY STAFF DASHBOARD
========================================== */

function getCambodiaGreeting() {

  const hourText = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Phnom_Penh",
    hour: "2-digit",
    hourCycle: "h23"
  }).format(new Date());

  const hour = Number(hourText);

  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";

}

function updateDashboardGreeting(account = null) {
  const greeting = getCambodiaGreeting();

  if (loginGreetingTextElement) {
    loginGreetingTextElement.textContent = `${greeting}!`;
  }

  if (greetingTextElement) {
    const fullName = account
      ? (account.name || "Staff Member")
      : (profileNameElement?.textContent || "Staff Member");
    // LBS staff are addressed by their family/last name.
    // Master Sheet names are expected in the format: Family name Given name.
    const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
    const lastName = nameParts.length > 1
      ? nameParts[nameParts.length - 1]
      : (nameParts[0] || fullName);

    const greetingTitle =
      account?.role === "receptionist"
        ? "Miss"
        : (account?.role === "teacher" || account?.role === "superAdmin")
          ? "Teacher"
          : "";

    greetingTextElement.textContent = greetingTitle
      ? `${greeting}, ${greetingTitle} ${lastName}`
      : `${greeting}, ${lastName}`;
  }
}

// Refresh the greeting while the dashboard remains open,
// using Cambodia local time rather than the device's time zone.
let currentGreetingAccount = null;
updateDashboardGreeting(currentGreetingAccount);
setInterval(() => {
  updateDashboardGreeting(currentGreetingAccount);
}, 60 * 1000);

function displayDashboard(user, account) {

  const displayName =
    account.name ||
    user.displayName ||
    user.email;

  const displayRole =
    roleLabels[account.role] ||
    account.role;

  profileNameElement.textContent = displayName;
  profileRoleElement.textContent = displayRole;
  signedInEmailElement.textContent = user.email || account.email || "";
  currentGreetingAccount = { name: displayName, role: account.role };
  updateDashboardGreeting(currentGreetingAccount);

  /* Leave approval is available to every active Super Admin and only
     the two specifically authorized Brand Manager accounts. */
  const normalizedRole = String(account.role || "")
    .trim().toLowerCase().replace(/[\s_-]/g, "");
  const isSuperAdmin = normalizedRole === "superadmin";
  const managerEmail = String(user.email || account.email || "")
    .trim().toLowerCase();
  const isAuthorizedBrandManager = [
    "sohanhon.97@gmail.com",
    "lysovannarath001@gmail.com"
  ].includes(managerEmail) &&
    (normalizedRole === "brandmanager" || normalizedRole === "admin");
  const canManageLeave = isSuperAdmin || isAuthorizedBrandManager;

  if (managementSection) {
    managementSection.hidden = !canManageLeave;
    if (canManageLeave) {
      managementSection.removeAttribute("hidden");
      managementSection.style.display = "block";
    } else {
      managementSection.style.display = "none";
    }
  }
  if (managementServices) {
    managementServices.innerHTML = "";

    if (canManageLeave) {
      const leaveApprovalButton = document.createElement("button");
      leaveApprovalButton.type = "button";
      leaveApprovalButton.className = "service-item";
      leaveApprovalButton.dataset.action = "leave-manager";
      leaveApprovalButton.innerHTML =
        '<span aria-hidden="true" style="display:grid;place-items:center;width:48px;height:48px;border-radius:14px;background:#fff;color:#176b42;box-shadow:0 2px 8px rgba(0,0,0,.08)">' +
        '<svg viewBox="0 0 48 48" width="30" height="30"><path d="M10 7h28v34H10zM16 16h16M16 23h16M16 30h8" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="m27 32 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
        '<p>Approve Leave Request</p><span class="coming-soon-label">Authorized Management Only</span>';
      managementServices.appendChild(leaveApprovalButton);
    }

    if (isSuperAdmin) {
      const approvalButton = document.createElement("button");
      approvalButton.type = "button";
      approvalButton.className = "service-item";
      approvalButton.dataset.action = "kpi-manager";
      approvalButton.innerHTML =
        '<span aria-hidden="true" style="display:grid;place-items:center;width:48px;height:48px;border-radius:14px;background:#fff;color:#176b42;box-shadow:0 2px 8px rgba(0,0,0,.08)">' +
        '<svg viewBox="0 0 48 48" width="30" height="30"><path d="M10 8h28v32H10zM16 17h16M16 24h16M16 31h9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="m28 32 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
        '<p>KPI Approval</p><span class="coming-soon-label">Super Admin Only</span>';
      managementServices.appendChild(approvalButton);

      const previewButton = document.createElement("button");
      previewButton.type = "button";
      previewButton.className = "service-item";
      previewButton.dataset.action = "staff-dashboard-preview";
      previewButton.innerHTML =
        '<span aria-hidden="true" style="display:grid;place-items:center;width:48px;height:48px;border-radius:14px;background:#fff;color:#176b42;box-shadow:0 2px 8px rgba(0,0,0,.08)">' +
        '<svg viewBox="0 0 48 48" width="30" height="30"><circle cx="18" cy="16" r="7" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M5 39c1-8 5-12 13-12s12 4 13 12M33 13h10M33 20h10M33 27h10" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg></span>' +
        '<p>Staff Dashboard Preview</p><span class="coming-soon-label">Super Admin Only</span>';
      managementServices.appendChild(previewButton);
    }
  }

  /* Profile photo upload is postponed. The profile icon opens
     a small menu containing the Sign Out action. */
  profileButton.title = "Open profile menu";
  closeProfileMenu();

  showDashboardView();

}

/* ==========================================
   PROFILE MENU
========================================== */

function openProfileMenu() {
  if (!profileMenu || !profileButton) return;
  profileMenu.hidden = false;
  profileMenu.style.display = "block";
  profileButton.setAttribute("aria-expanded", "true");
}

function closeProfileMenu() {
  if (!profileMenu || !profileButton) return;
  profileMenu.hidden = true;
  profileMenu.style.display = "none";
  profileButton.setAttribute("aria-expanded", "false");
}

// Explicitly start closed so the menu behaves consistently on desktop and mobile.
closeProfileMenu();

profileButton?.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  const isOpen = profileButton.getAttribute("aria-expanded") === "true";
  if (isOpen) closeProfileMenu();
  else openProfileMenu();
});

profileMenu?.addEventListener("click", (event) => {
  event.stopPropagation();
});

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element) || !event.target.closest(".profile-menu-wrap")) {
    closeProfileMenu();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeProfileMenu();
    profileButton?.focus();
  }
});

/* ==========================================
   GOOGLE SIGN-IN
========================================== */

loginButton.addEventListener("click", async () => {

  try {

    loginButton.disabled = true;

    showMessage("Connecting to Google...");

    await signInWithPopup(auth, provider);

  } catch (error) {

    console.error("Google sign-in error:", error);

    if (error.code === "auth/popup-closed-by-user") {

      showMessage("Sign-in window was closed.");

    } else if (error.code === "auth/unauthorized-domain") {

      showMessage(
        "This website domain is not authorized in Firebase.",
        "error"
      );

    } else {

      showMessage(
        "Unable to sign in: " + error.message,
        "error"
      );

    }

  } finally {

    loginButton.disabled = false;

  }

});

/* ==========================================
   SIGN OUT BUTTON
========================================== */

signOutButton.addEventListener("click", async () => {

  closeProfileMenu();

  try {

    signOutButton.disabled = true;

    await signOut(auth);

  } catch (error) {

    console.error("Sign-out error:", error);

    alert(
      "Unable to sign out. Please try again."
    );

  } finally {

    signOutButton.disabled = false;

  }

});

/* ==========================================
   AUTHENTICATION STATE
========================================== */

let checkingUser = false;

onAuthStateChanged(auth, async (user) => {

  if (!user) {

    checkingUser = false;
    clearCachedServiceFramesOnSignOut();
    showLoginView();

    return;
  }

  if (checkingUser) return;

  checkingUser = true;

  loginButton.style.display = "none";

  showMessage(
    "Checking your LBS staff account..."
  );

  try {

    const account = await verifyUserAccess(user);

    displayDashboard(user, account);

    // Preload Payslip after the dashboard's identity check so it is ready
    // in the background when the staff member opens it.
    preloadPayslipPortal();

    // Attendance Scanner connects only when the user opens Attendance.
    // This keeps the initial dashboard login lightweight.

    console.log("Verified account:", {
      uid: user.uid,
      email: user.email,
      role: account.role
    });

  } catch (error) {

    console.error("Access verification error:", error);

    const message =
      error.code === "permission-denied"
        ? "Your account could not be verified. Please check with an LBS administrator."
        : error.message ||
          "Unable to verify your LBS account.";

    await denyAccess(message);

  } finally {

    checkingUser = false;

  }

});

/* ==========================================
   LBS WEBSITE ATTENDANCE SCANNER
   Pre-connects the signed-in LBS HR & Payroll account before staff open attendance.
   The existing dashboard and other services remain unchanged.
========================================== */

const LBS_ATTENDANCE_WEB_APP_URL =
  "https://script.google.com/macros/s/AKfycbzp0t5pZZ-T2pxoXeiQkmjdGRIUyjVzR6tMqo9riXbeL_BPbLxsQSYpLWDXoQeW5uc/exec";

let attendanceModal = null;
let attendanceFrame = null;
let attendanceBackendWindow = null;
let attendancePreloadHost = null;
let attendanceAccountConnected = false;
let attendanceConnectionStarting = false;
let attendanceOpening = false;
let attendanceQrScanner = null;
let attendanceQrRunning = false;
let attendanceQrStarting = false;
let attendanceOpenRequested = false;
let attendancePendingQrText = '';

function ensureAttendancePreconnection(user = auth.currentUser) {
  if (!user || attendanceAccountConnected || attendanceConnectionStarting) return;
  attendanceConnectionStarting = true;

  if (!attendancePreloadHost) {
    attendancePreloadHost = document.createElement("div");
    attendancePreloadHost.id = "lbsAttendancePreloadHost";
    attendancePreloadHost.style.cssText = "position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;z-index:-1";
    document.body.append(attendancePreloadHost);
  }

  if (!attendanceFrame) {
    attendanceFrame = document.createElement("iframe");
    attendanceFrame.title = "LBS HR & Payroll secure attendance connection";
    attendanceFrame.setAttribute("aria-hidden", "true");
    attendanceFrame.style.cssText = "width:1px;height:1px;border:0";
    attendanceFrame.src = LBS_ATTENDANCE_WEB_APP_URL;
    attendancePreloadHost.append(attendanceFrame);
  }
}

function closeAttendanceScanner() {
  if (attendanceQrScanner && attendanceQrRunning) {
    attendanceQrScanner.stop().catch(() => {}).finally(() => {
      attendanceQrRunning = false;
      try { attendanceQrScanner.clear(); } catch (_) {}
      attendanceQrScanner = null;
    });
  }
  if (attendanceModal) attendanceModal.remove();
  attendanceModal = null;
  attendanceOpening = false;
  attendanceOpenRequested = false;
  if (attendanceFrame && attendancePreloadHost) attendancePreloadHost.append(attendanceFrame);
  document.body.style.overflow = "";
}

function loadAttendanceQrLibrary() {
  if (window.Html5Qrcode) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let script = document.getElementById("lbsHtml5QrScript");
    if (script) {
      if (window.Html5Qrcode) return resolve();
      script.addEventListener("load", resolve, { once: true });
      script.addEventListener("error", () => reject(new Error("QR scanner library could not load.")), { once: true });
      return;
    }
    script = document.createElement("script");
    script.id = "lbsHtml5QrScript";
    script.src = "https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("QR scanner library could not load. Check your internet connection."));
    document.head.append(script);
  });
}

async function stopAttendanceCamera() {
  if (!attendanceQrScanner || !attendanceQrRunning) return;
  try { await attendanceQrScanner.stop(); } catch (_) {}
  try { attendanceQrScanner.clear(); } catch (_) {}
  attendanceQrScanner = null;
  attendanceQrRunning = false;
  const stop = document.getElementById("lbsAttendanceStopCamera");
  const reader = document.getElementById("lbsParentQrReader");
  if (stop) stop.style.display = "none";
  if (reader) reader.style.display = "none";
}

async function startAttendanceCamera() {
  if (attendanceQrStarting || attendanceQrRunning) return;

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    const status = document.getElementById("lbsAttendanceCameraStatus");
    if (status) status.textContent =
      "Camera access is unavailable. Please use the published HTTPS website and the latest Safari or Chrome.";
    return;
  }

  attendanceQrStarting = true;
  const status = document.getElementById("lbsAttendanceCameraStatus");
  const reader = document.getElementById("lbsParentQrReader");

  try {
    if (reader) reader.style.display = "block";
    if (status) status.textContent = "Requesting camera permission…";
    await loadAttendanceQrLibrary();

    attendanceQrScanner = new window.Html5Qrcode(
      "lbsParentQrReader",
      { verbose: false }
    );

    await attendanceQrScanner.start(
      { facingMode: "environment" },
      {
        fps: 12,
        aspectRatio: 4 / 3,
        qrbox: (viewfinderWidth, viewfinderHeight) => {
          const size = Math.max(
            180,
            Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.90)
          );
          return { width: size, height: size };
        },
        disableFlip: false
      },
      async decodedText => {
        const qrText = String(decodedText || "").trim();

        if (!qrText.startsWith("LBSATTEND|")) {
          if (status) status.textContent =
            "This is not an LBS attendance QR code. Please scan the official school QR code.";
          return;
        }

        await stopAttendanceCamera();

        // Once a valid attendance QR code is read, remove the camera section
        // completely so the attendance form can use the full phone screen.
        const cameraPanel = document.getElementById("lbsAttendanceCameraPanel");
        // Remove the entire camera panel from the layout (not just hide its video).
        // This releases its flex space on small phone screens.
        if (cameraPanel) cameraPanel.remove();
        if (attendanceFrame) {
          attendanceFrame.style.cssText = "display:block;width:100%;height:100%;min-height:0;min-width:0;border:0;flex:1 1 100%;background:#f4f8f5";
        }

        attendancePendingQrText = qrText;
        deliverAttendanceQrWhenReady();

        if (status) status.textContent = attendanceBackendWindow
          ? "QR code scanned. Complete the attendance form below."
          : "QR code scanned. Connecting securely to LBS HR & Payroll…";
      }
    );

    attendanceQrRunning = true;
    const stopButton = document.getElementById("lbsAttendanceStopCamera");
    if (stopButton) stopButton.style.display = "block";

    if (status) status.textContent =
      "Camera is active. Point it at the official LBS attendance QR code.";
  } catch (error) {
    console.error("LBS HR & Payroll camera error:", error);
    const detail = error && error.name
      ? `${error.name}: ${error.message || "Camera could not start."}`
      : (error.message || String(error));
    if (status) status.textContent = detail;
    if (reader) reader.style.display = "none";
    if (attendanceQrScanner) {
      try { await attendanceQrScanner.clear(); } catch (_) {}
    }
    attendanceQrScanner = null;
    attendanceQrRunning = false;
  } finally {
    attendanceQrStarting = false;
  }
}

// Preload the QR library without blocking sign-in or dashboard use. This makes
// the camera more likely to start immediately when the Attendance tile is tapped.
loadAttendanceQrLibrary().catch(error => {
  console.warn("LBS QR library preload failed; it will retry when the camera opens.", error);
});

function deliverAttendanceQrWhenReady() {
  if (!attendancePendingQrText || !attendanceBackendWindow) return;
  const qrText = attendancePendingQrText;
  attendancePendingQrText = "";
  attendanceBackendWindow.postMessage(
    { type: "LBS_HR_PAYROLL_QR_SCANNED", qrText },
    "*"
  );
  const status = document.getElementById("lbsAttendanceCameraStatus");
  if (status) status.textContent =
    "QR code scanned. Complete the attendance form below.";
}

function showAttendanceScanner() {
  if (attendanceOpening || attendanceModal) return;
  attendanceOpening = true;
  if (!auth.currentUser) {
    attendanceOpening = false;
    alert("Please sign in to LBS HR & Payroll first.");
    return;
  }

  const overlay = document.createElement("div");
  overlay.id = "lbsAttendanceModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "LBS HR & Payroll");
  overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(15,25,20,.72);display:flex;align-items:center;justify-content:center;padding:env(safe-area-inset-top,6px) 8px env(safe-area-inset-bottom,6px);box-sizing:border-box";

  const panel = document.createElement("div");
  panel.style.cssText = "position:relative;width:min(100%,600px);height:min(96vh,900px);height:min(96dvh,900px);max-height:96dvh;min-height:0;background:#f4f8f5;border-radius:14px;overflow:hidden;box-shadow:0 18px 60px rgba(0,0,0,.28);display:flex;flex-direction:column";

  const topbar = document.createElement("div");
  topbar.style.cssText = "height:48px;min-height:48px;flex:0 0 48px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 12px;background:#176b42;color:#fff;font:600 14px Arial,sans-serif;box-sizing:border-box";
  const heading = document.createElement("span");
  heading.textContent = "LBS HR & Payroll";
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.textContent = "Close ✕";
  closeButton.setAttribute("aria-label", "Close attendance scanner");
  closeButton.style.cssText = "flex:0 0 auto;border:0;border-radius:0;padding:8px 13px;background:#c9232b;color:#fff;font:700 13px Arial,sans-serif;line-height:1.2;white-space:nowrap;cursor:pointer;box-shadow:0 2px 6px rgba(140,20,25,.22)";
  closeButton.addEventListener("click", closeAttendanceScanner);
  topbar.append(heading, closeButton);

  const cameraPanel = document.createElement("div");
  cameraPanel.id = "lbsAttendanceCameraPanel";
  cameraPanel.style.cssText = "flex:0 0 auto;min-width:0;min-height:0;padding:10px 12px 8px;background:#f4f8f5;border-bottom:1px solid #dce7df;box-sizing:border-box;overflow:visible";
  const cameraTitle = document.createElement("div");
  cameraTitle.textContent = "1. Scan the attendance QR code";
  cameraTitle.style.cssText = "font:700 13px Arial,sans-serif;color:#105333;margin-bottom:5px";
  const reader = document.createElement("div");
  reader.id = "lbsParentQrReader";
  reader.style.cssText = "display:none;width:100%;height:clamp(280px,52vh,440px);max-height:54dvh;min-height:260px;overflow:hidden;border-radius:10px;background:#111;position:relative;flex:0 0 auto";
  const cameraStatus = document.createElement("div");
  cameraStatus.id = "lbsAttendanceCameraStatus";
  cameraStatus.textContent = "Opening camera… Your account connection will continue in the background.";
  cameraStatus.style.cssText = "font:12px/1.35 Arial,sans-serif;color:#52645a;background:#fff;border-radius:7px;padding:7px 8px;margin-top:5px;box-sizing:border-box";
  const stopButton = document.createElement("button");
  stopButton.id = "lbsAttendanceStopCamera";
  stopButton.type = "button";
  stopButton.textContent = "Stop Camera";
  stopButton.style.cssText = "display:none;width:100%;min-height:38px;border:1px solid #dce7df;border-radius:8px;padding:8px;background:#edf5ef;color:#105333;font:700 13px Arial,sans-serif;cursor:pointer;margin-top:5px;margin-bottom:0;box-sizing:border-box";
  stopButton.addEventListener("click", stopAttendanceCamera);
  const cameraStyle = document.createElement("style");
  cameraStyle.textContent = `#lbsParentQrReader video{width:100%!important;height:100%!important;object-fit:contain!important}#lbsParentQrReader canvas{max-width:100%!important}`;
  cameraPanel.append(cameraTitle, reader, cameraStatus, stopButton, cameraStyle);

  if (attendanceFrame) {
    attendanceFrame.removeAttribute("aria-hidden");
    attendanceFrame.style.cssText = "width:100%;height:100%;min-height:0;min-width:0;border:0;flex:1 1 0;background:#f4f8f5";
  }
  panel.append(topbar, cameraPanel);
  if (attendanceFrame) panel.append(attendanceFrame);
  overlay.append(panel);
  overlay.addEventListener("click", event => { if (event.target === overlay) closeAttendanceScanner(); });
  document.addEventListener("keydown", handleAttendanceEscape);
  attendanceModal = overlay;
  document.body.append(overlay);
  document.body.style.overflow = "hidden";
  attendanceOpening = false;
  attendanceOpenRequested = false;

  // Start camera immediately from the user's Attendance tile click.
  // The Apps Script staff/session handshake starts separately in the background.
  startAttendanceCamera();
  ensureAttendancePreconnection(auth.currentUser);
}

function handleAttendanceEscape(event) {
  if (event.key === "Escape" && attendanceModal) {
    closeAttendanceScanner();
    document.removeEventListener("keydown", handleAttendanceEscape);
  }
}

// Complete the Apps Script session handoff in the background after the scanner
// opens. Camera startup does not wait for this handshake; server-side checks
// remain in place before attendance can be submitted.
window.addEventListener("message", async event => {
  if (!attendanceFrame || !event.source || !event.data ||
      typeof event.data !== "object") return;

  const originHost = (() => {
    try { return new URL(event.origin).hostname; }
    catch (_) { return ""; }
  })();

  const isGoogleAppsScriptOrigin =
    originHost === "script.google.com" ||
    originHost === "script.googleusercontent.com" ||
    originHost.endsWith(".googleusercontent.com");

  const isKnownAttendanceWindow =
    event.source === attendanceFrame.contentWindow ||
    event.source === attendanceBackendWindow;

  // Apps Script may forward messages from a nested Google-hosted frame.
  if (event.data.type === "LBS_ATTENDANCE_READY") {
    if (!isGoogleAppsScriptOrigin) return;
    attendanceBackendWindow = event.source;

    // The camera is already running; reveal the attendance form portal only when
    // its background connection is ready.
    const visibleAttendancePanel = document.querySelector("#lbsAttendanceModal > div");
    if (visibleAttendancePanel && attendanceFrame && attendanceFrame.parentElement !== visibleAttendancePanel) {
      attendanceFrame.removeAttribute("aria-hidden");
      attendanceFrame.style.cssText = "width:100%;height:100%;min-height:220px;min-width:0;border:0;flex:1 1 0;background:#f4f8f5";
      visibleAttendancePanel.append(attendanceFrame);
    }

    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Your LBS HR & Payroll session has ended. Please sign in again.");

      const idToken = await user.getIdToken();
      if (!attendanceBackendWindow) return;

      attendanceBackendWindow.postMessage(
        { type: "LBS_HR_PAYROLL_AUTH", idToken },
        "*"
      );

      const status = document.getElementById("lbsAttendanceCameraStatus");
      if (status) status.textContent =
        "Connecting your LBS HR & Payroll account securely…";

      deliverAttendanceQrWhenReady();
    } catch (error) {
      console.error("LBS HR & Payroll authentication handoff failed:", error);
      const status = document.getElementById("lbsAttendanceCameraStatus");
      if (status) status.textContent =
        error.message || "Unable to verify your LBS HR & Payroll account.";
    }
    return;
  }

  if (!isKnownAttendanceWindow || !isGoogleAppsScriptOrigin) return;

  if (event.data.type === "LBS_ATTENDANCE_VERIFIED") {
    attendanceAccountConnected = true;
    attendanceConnectionStarting = false;

    const status = document.getElementById("lbsAttendanceCameraStatus");
    if (status && !attendanceQrRunning) {
      status.textContent =
        "Your LBS HR & Payroll account is connected. Click the button to open the camera.";
    }

    deliverAttendanceQrWhenReady();
    return;
  }

  if (event.data.type === "LBS_ATTENDANCE_VERIFY_FAILED") {
    attendanceConnectionStarting = false;
    attendanceAccountConnected = false;
    const status = document.getElementById("lbsAttendanceCameraStatus");
    if (status) status.textContent =
      event.data.message ||
      "Unable to connect your LBS HR & Payroll account. Please close and try again.";
    return;
  }

  if (event.data.type === "LBS_ATTENDANCE_RESULT") {
    console.info("LBS HR & Payroll attendance response received.");
  }
});

// Open the scanner from the existing Check In and Check Out dashboard tile.
// The account is pre-connected in the background after dashboard sign-in.
document.addEventListener("click", event => {
  const attendanceLink = event.target instanceof Element
    ? event.target.closest('[data-service="attendance"]')
    : null;
  if (!attendanceLink) return;
  event.preventDefault();
  showAttendanceScanner();
});

// Do not pre-connect the Attendance Scanner during dashboard startup.
// showAttendanceScanner() starts the secure connection only when requested.


/* ==========================================
   LBS KPI CENTER
   Opens the Apps Script KPI portal inside the
   signed-in LBS HR & Payroll dashboard.
========================================== */

const LBS_KPI_PORTAL_URL =
  "https://script.google.com/macros/s/AKfycbyVDisIlR8jfOuu5grPE7ngrUxDmARsbxEB5drZQyYrb7nkhKIqSO30GbSXYtHUeUTF/exec?view=portal";
const LBS_KPI_PREVIEW_URL =
  "https://script.google.com/macros/s/AKfycbyVDisIlR8jfOuu5grPE7ngrUxDmARsbxEB5drZQyYrb7nkhKIqSO30GbSXYtHUeUTF/exec?view=kpiPreview";
const LBS_KPI_MANAGER_URL =
  "https://script.google.com/macros/s/AKfycbyVDisIlR8jfOuu5grPE7ngrUxDmARsbxEB5drZQyYrb7nkhKIqSO30GbSXYtHUeUTF/exec?view=manager";

let kpiManagerModal = null;
let kpiManagerFrame = null;
let kpiManagerBackendWindow = null;

function closeKpiManagerDashboard() {
  // Keep the iframe alive so reopening KPI Approval does not reload Apps Script
  // or repeat its authentication handshake during the same signed-in session.
  if (kpiManagerModal) kpiManagerModal.style.display = "none";
  document.body.style.overflow = "";
  document.removeEventListener("keydown", handleKpiManagerEscape);
}

function handleKpiManagerEscape(event) {
  if (event.key === "Escape" && kpiManagerModal) closeKpiManagerDashboard();
}

function openKpiManagerDashboard() {
  if (!auth.currentUser) {
    alert("Please sign in to LBS HR & Payroll first.");
    return;
  }
  if (currentGreetingAccount?.role !== "superAdmin") {
    alert("Only LBS Super Admin accounts can access KPI approval.");
    return;
  }

  if (kpiManagerModal) {
    kpiManagerModal.style.display = "flex";
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKpiManagerEscape);
    return;
  }

  const overlay = document.createElement("div");
  overlay.id = "lbsKpiManagerModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.style.cssText = "position:fixed;inset:0;z-index:100001;background:rgba(10,25,18,.72);display:flex;align-items:center;justify-content:center;padding:6px;box-sizing:border-box";

  const panel = document.createElement("div");
  panel.style.cssText = "width:min(100%,1100px);height:min(95vh,1000px);height:min(95dvh,1000px);display:flex;flex-direction:column;overflow:hidden;border-radius:16px;background:#f4f8f5;box-shadow:0 18px 60px rgba(0,0,0,.3)";

  const header = document.createElement("div");
  header.style.cssText = "height:52px;min-height:52px;display:flex;align-items:center;justify-content:space-between;padding:0 14px;background:#dff1e6;color:#145c38;font:700 15px Arial,sans-serif";
  const title = document.createElement("strong");
  title.textContent = "LBS KPI Approval";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Close ✕";
  close.style.cssText = "border:0;border-radius:20px;background:#c9232b;color:#fff;padding:7px 11px;font-weight:700;cursor:pointer";
  close.addEventListener("click", closeKpiManagerDashboard);
  header.append(title, close);

  const frame = document.createElement("iframe");
  frame.title = "LBS KPI Approval Dashboard";
  frame.src = LBS_KPI_MANAGER_URL;
  frame.style.cssText = "width:100%;height:100%;min-height:0;flex:1;border:0;background:#f4f8f5";
  frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");

  kpiManagerFrame = frame;
  panel.append(header, frame);
  overlay.append(panel);
  overlay.addEventListener("click", event => {
    if (event.target === overlay) closeKpiManagerDashboard();
  });
  document.addEventListener("keydown", handleKpiManagerEscape);
  document.body.append(overlay);
  document.body.style.overflow = "hidden";
  kpiManagerModal = overlay;
}

/* ==========================================
   SUPER ADMIN: READ-ONLY STAFF DASHBOARD PREVIEW
   This does not sign in as the selected staff member.
   It displays the shared dashboard layout with their
   staff identity; every service is deliberately disabled.
========================================== */

let staffPreviewModal = null;
let staffPreviewDirectory = [];
let staffPreviewLoading = false;

function closeStaffDashboardPreview() {
  if (staffPreviewModal) staffPreviewModal.remove();
  staffPreviewModal = null;
  document.body.style.overflow = "";
  document.removeEventListener("keydown", handleStaffPreviewEscape);
}

function handleStaffPreviewEscape(event) {
  if (event.key === "Escape" && staffPreviewModal) {
    closeStaffDashboardPreview();
  }
}

function getPreviewRole(staff) {
  const role = String(staff.role || "").trim();
  if (roleLabels[role] && role !== "superAdmin") return role;
  return approvedReceptionists[staff.staffId] ? "receptionist" : "teacher";
}

function createStaffPreviewModal() {
  const overlay = document.createElement("div");
  overlay.id = "lbsStaffPreviewModal";
  overlay.style.cssText = "position:fixed;inset:0;z-index:10020;background:rgba(12,28,20,.72);display:flex;align-items:flex-start;justify-content:center;padding:18px;overflow:auto";

  const panel = document.createElement("div");
  panel.style.cssText = "width:min(100%,1050px);min-height:80vh;background:#f5f8f6;border-radius:18px;overflow:hidden;box-shadow:0 18px 60px rgba(0,0,0,.3)";

  const bar = document.createElement("div");
  bar.style.cssText = "position:sticky;top:0;z-index:2;background:#fff;border-bottom:1px solid #dce8e0;padding:14px 18px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap";
  const heading = document.createElement("div");
  heading.innerHTML = '<strong style="display:block;color:#176b42;font-size:16px">STAFF PREVIEW MODE</strong><span style="font-size:12px;color:#5e6e64">Read-only view — no staff account is being accessed.</span>';
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "← Return to Super Admin";
  close.style.cssText = "border:0;border-radius:10px;background:#176b42;color:white;padding:11px 15px;font-weight:700;cursor:pointer";
  close.addEventListener("click", closeStaffDashboardPreview);
  bar.append(heading, close);

  const selectorArea = document.createElement("div");
  selectorArea.style.cssText = "padding:16px 20px;background:#fff;border-bottom:1px solid #e2eae5;display:grid;gap:8px";
  const label = document.createElement("label");
  label.textContent = "Select an active staff member";
  label.style.cssText = "font-weight:700;color:#294b38;font-size:14px";
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Search by staff name or ID...";
  search.setAttribute("aria-label", "Search active staff");
  search.style.cssText = "width:100%;box-sizing:border-box;border:1px solid #cbd9d0;border-radius:10px;padding:12px;font:inherit";
  const select = document.createElement("select");
  select.style.cssText = "width:100%;box-sizing:border-box;border:1px solid #cbd9d0;border-radius:10px;padding:12px;background:#fff;font:inherit";
  selectorArea.append(label, search, select);

  const previewArea = document.createElement("div");
  previewArea.style.cssText = "padding:16px;min-height:300px";
  const panelContent = document.createElement("div");
  panel.append(bar, selectorArea, previewArea);
  overlay.append(panel);
  overlay.addEventListener("click", event => {
    if (event.target === overlay) closeStaffDashboardPreview();
  });
  document.addEventListener("keydown", handleStaffPreviewEscape);
  document.body.append(overlay);
  document.body.style.overflow = "hidden";
  staffPreviewModal = overlay;

  function renderOptions(filter = "") {
    const term = filter.trim().toLowerCase();
    const filtered = staffPreviewDirectory.filter(staff =>
      `${staff.name} ${staff.staffId}`.toLowerCase().includes(term)
    );
    select.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement("option");
      empty.textContent = "No active staff found";
      empty.value = "";
      select.append(empty);
      renderSelected(null);
      return;
    }
    for (const staff of filtered) {
      const option = document.createElement("option");
      option.value = staff.staffId;
      option.textContent = `${staff.name} — ${staff.staffId}`;
      select.append(option);
    }
    renderSelected(filtered[0]);
  }

  function renderSelected(staff) {
    previewArea.replaceChildren();
    if (!staff) {
      const note = document.createElement("p");
      note.textContent = "Choose an active staff member to preview the dashboard.";
      note.style.cssText = "padding:24px;text-align:center;color:#66756b";
      previewArea.append(note);
      return;
    }

    const info = document.createElement("div");
    info.style.cssText = "background:#fff;border:1px solid #dce8e0;border-radius:12px;padding:12px 16px;margin-bottom:14px;color:#34483b;font-size:13px";
    const role = getPreviewRole(staff);
    info.textContent = `Previewing: ${staff.name}  |  Staff ID: ${staff.staffId}  |  Role: ${roleLabels[role] || "Teacher"}`;

    const clone = dashboardView.cloneNode(true);
    clone.removeAttribute("id");
    clone.hidden = false;
    clone.style.cssText = "display:block!important;visibility:visible!important;max-width:100%;background:transparent;padding:0;margin:0;box-shadow:none";
    clone.querySelector("#managementSection")?.remove();
    clone.querySelector("#profileMenu")?.remove();
    const nameNode = clone.querySelector("#profileName");
    const roleNode = clone.querySelector("#profileRole");
    const emailNode = clone.querySelector("#signedInEmail");
    const greetingNode = clone.querySelector("#dashboardGreeting");
    if (nameNode) nameNode.textContent = staff.name;
    if (roleNode) roleNode.textContent = roleLabels[role] || "Teacher";
    if (emailNode) emailNode.textContent = `Staff ID: ${staff.staffId}`;
    if (greetingNode) {
      const words = staff.name.trim().split(/\s+/).filter(Boolean);
      const lastName = words.length > 1 ? words[words.length - 1] : (words[0] || "Staff Member");
      const title = role === "receptionist" ? "Miss" : role === "teacher" ? "Teacher" : "";
      greetingNode.textContent = `${getCambodiaGreeting()}, ${title ? title + " " : ""}${lastName}`;
    }
    clone.querySelectorAll("[id]").forEach(node => node.removeAttribute("id"));
    clone.querySelectorAll("button, a, input, select, textarea").forEach(control => {
      if ("disabled" in control) control.disabled = true;
      control.setAttribute("aria-disabled", "true");
      control.removeAttribute("href");
      control.tabIndex = -1;
    });
    clone.style.pointerEvents = "none";
    clone.style.userSelect = "none";
    const kpiPreviewTile = clone.querySelector('[data-service="kpi"]');
    if (kpiPreviewTile) {
      kpiPreviewTile.disabled = false;
      kpiPreviewTile.removeAttribute("disabled");
      kpiPreviewTile.removeAttribute("aria-disabled");
      kpiPreviewTile.tabIndex = 0;
      kpiPreviewTile.style.pointerEvents = "auto";
      kpiPreviewTile.style.cursor = "pointer";
      kpiPreviewTile.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        openKpiPreviewPortal({ staffId: staff.staffId, name: staff.name });
      });
    }
    const attendancePreviewTile = clone.querySelector('[data-service="attendanceRecord"]');
    if (attendancePreviewTile) {
      attendancePreviewTile.disabled = false;
      attendancePreviewTile.removeAttribute("disabled");
      attendancePreviewTile.removeAttribute("aria-disabled");
      attendancePreviewTile.tabIndex = 0;
      attendancePreviewTile.style.pointerEvents = "auto";
      attendancePreviewTile.style.cursor = "pointer";
      attendancePreviewTile.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        openAttendanceRecordPortal({ staffId: staff.staffId, name: staff.name });
      });
    }
    info.append(document.createElement("br"));
    const disclaimer = document.createElement("span");
    disclaimer.textContent = " Services are available in read-only preview where supported. Attendance Record and KPI Center open the selected staff member’s information. Payslip and leave previews are not enabled yet.";
    disclaimer.style.color = "#6c786f";
    info.append(disclaimer);
    previewArea.append(info, clone);
  }

  search.addEventListener("input", () => renderOptions(search.value));
  select.addEventListener("change", () => {
    const selected = staffPreviewDirectory.find(item => item.staffId === select.value);
    renderSelected(selected || null);
  });
  renderOptions();
}

async function openStaffDashboardPreview() {
  if (auth.currentUser === null) return;
  if (staffPreviewLoading) return;
  staffPreviewLoading = true;
  try {
    const userSnapshot = await getDoc(doc(db, "users", auth.currentUser.uid));
    if (!userSnapshot.exists() || userSnapshot.data().role !== "superAdmin" || userSnapshot.data().active !== true) {
      throw new Error("Only an active Super Admin can open Staff Dashboard Preview.");
    }
    const result = await getDocs(collection(db, "staff"));
    staffPreviewDirectory = result.docs
      .map(staffDoc => ({ staffId: staffDoc.id, ...staffDoc.data() }))
      .filter(staff => staff.status === "Active" && staff.active === true)
      .map(staff => ({
        staffId: staff.staffId,
        name: String(staff.name || "").trim() || "Unnamed Staff",
        role: staff.role || ""
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    createStaffPreviewModal();
  } catch (error) {
    console.error("Staff dashboard preview error:", error);
    alert(error.message || "Unable to load the active staff directory. Please check the Firestore Rules and try again.");
  } finally {
    staffPreviewLoading = false;
  }
}

document.addEventListener("click", event => {
  const button = event.target instanceof Element
    ? event.target.closest('[data-action="staff-dashboard-preview"]')
    : null;
  if (!button) return;
  event.preventDefault();
  openStaffDashboardPreview();
});

document.addEventListener("click", event => {
  const button = event.target instanceof Element
    ? event.target.closest('[data-action="kpi-manager"]')
    : null;
  if (button) {
    event.preventDefault();
    openKpiManagerDashboard();
  }
});

let kpiModal = null;
let kpiFrame = null;
let kpiBackendWindow = null;
let kpiOpening = false;

function closeKpiPortal() {
  // Preserve the live KPI iframe. Reopening it in this login session is instant
  // and does not repeat the portal's initial identity/settings/records bootstrap.
  if (kpiModal) kpiModal.style.display = "none";
  kpiOpening = false;
  document.body.style.overflow = "";
  document.removeEventListener("keydown", handleKpiEscape);
}

function handleKpiEscape(event) {
  if (event.key === "Escape" && kpiModal) {
    closeKpiPortal();
  }
}

function openKpiPortal() {
  if (kpiOpening) return;

  if (!auth.currentUser) {
    alert("Please sign in to LBS HR & Payroll first.");
    return;
  }

  if (kpiModal) {
    kpiModal.style.display = "flex";
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKpiEscape);
    // Ask the already-authenticated portal to refresh its records without
    // repeating the Firebase token handshake.
    try {
      kpiFrame?.contentWindow?.postMessage({ type: "LBS_KPI_REFRESH" }, "*");
    } catch (error) {
      console.debug("KPI refresh request could not be sent:", error);
    }
    return;
  }

  kpiOpening = true;

  const overlay = document.createElement("div");
  overlay.id = "lbsKpiModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "LBS KPI Center");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:100000;background:rgba(15,25,20,.72);" +
    "display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box";

  const panel = document.createElement("div");
  panel.style.cssText =
    "position:relative;width:min(100%,760px);height:min(94vh,950px);height:min(94dvh,950px);" +
    "background:#f4f8f5;border-radius:18px;overflow:hidden;" +
    "box-shadow:0 18px 60px rgba(0,0,0,.28);display:flex;flex-direction:column";

  const topbar = document.createElement("div");
  topbar.style.cssText =
    "height:58px;min-height:58px;flex:0 0 58px;display:flex;align-items:center;" +
    "justify-content:space-between;gap:10px;padding:0 18px;background:linear-gradient(110deg,#e8f7ee 0%,#d4eee0 100%);color:#123d2b;" +
    "font:700 16px Arial,sans-serif;box-sizing:border-box;border-bottom:1px solid #c5e3d1";

  const heading = document.createElement("span");
  heading.textContent = "LBS KPI Center";

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.textContent = "Close ✕";
  closeButton.setAttribute("aria-label", "Close KPI Center");
  closeButton.style.cssText =
    "flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:7px;" +
    "border:0;border-radius:6px;padding:8px 13px;background:#c9232b;color:#fff;" +
    "font:700 13px Arial,sans-serif;line-height:1.15;white-space:nowrap;cursor:pointer;" +
    "box-shadow:0 2px 6px rgba(140,20,25,.22)";
  closeButton.addEventListener("click", closeKpiPortal);

  topbar.append(heading, closeButton);

  const frame = document.createElement("iframe");
  frame.id = "lbsKpiPortalFrame";
  frame.title = "LBS KPI Center";
  frame.src = LBS_KPI_PORTAL_URL;
  frame.setAttribute("allow", "camera");
  frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  frame.style.cssText =
    "width:100%;height:100%;min-height:0;border:0;flex:1;background:#f4f8f5";

  kpiFrame = frame;
  panel.append(topbar, frame);
  overlay.append(panel);

  // Compact, thumb-friendly modal header for phones.
  if (window.matchMedia("(max-width: 600px)").matches) {
    overlay.style.padding = "5px";
    panel.style.width = "100%";
    panel.style.height = "calc(100dvh - 10px)";
    panel.style.borderRadius = "14px";
    topbar.style.height = "52px";
    topbar.style.minHeight = "52px";
    topbar.style.flexBasis = "52px";
    topbar.style.padding = "0 12px";
    topbar.style.fontSize = "14px";
    closeButton.style.padding = "7px 10px";
    closeButton.style.fontSize = "12px";
  }

  overlay.addEventListener("click", event => {
    if (event.target === overlay) closeKpiPortal();
  });

  document.addEventListener("keydown", handleKpiEscape);
  kpiModal = overlay;
  document.body.append(overlay);
  document.body.style.overflow = "hidden";
  kpiOpening = false;
}

/* Secure token handoff for the teacher KPI portal and the separate
   Super Admin approval page. The manager page uses its own READY message
   so the two iframe connections cannot be confused. */
window.addEventListener("message", async event => {
  if (!event.source || !event.data || typeof event.data !== "object") return;

  const host = (() => {
    try { return new URL(event.origin).hostname; }
    catch (_) { return ""; }
  })();

  const isGoogleAppsScriptOrigin =
    host === "script.google.com" ||
    host === "script.googleusercontent.com" ||
    host.endsWith(".googleusercontent.com");

  if (!isGoogleAppsScriptOrigin) return;

  const isManagerReady =
    !!kpiManagerFrame && event.data.type === "LBS_KPI_MANAGER_READY";
  const isPortalReady =
    !!kpiFrame && event.data.type === "LBS_KPI_READY";

  if (!isManagerReady && !isPortalReady) return;

  if (isManagerReady) kpiManagerBackendWindow = event.source;
  if (isPortalReady) kpiBackendWindow = event.source;

  try {
    const user = auth.currentUser;
    if (!user) {
      throw new Error("Your LBS HR & Payroll session has ended. Please sign in again.");
    }

    const idToken = await user.getIdToken();
    const targetWindow = isManagerReady
      ? kpiManagerBackendWindow
      : kpiBackendWindow;

    if (!targetWindow) return;

    // Apps Script may serve the page through a Google-hosted redirect frame.
    // Use wildcard target origin after validating the READY message origin.
    targetWindow.postMessage({ type: "LBS_KPI_AUTH", idToken }, "*");
  } catch (error) {
    console.error("LBS KPI authentication handoff failed:", error);
    const frame = isManagerReady ? kpiManagerFrame : kpiFrame;
    if (frame) {
      const message = document.createElement("div");
      message.textContent =
        error.message || "Unable to connect your LBS account to KPI Center.";
      message.style.cssText =
        "padding:16px;color:#a12622;background:#fff0ef;font:14px Arial,sans-serif";
      frame.insertAdjacentElement("beforebegin", message);
    }
  }
});

/* Open KPI Center from the Request KPI dashboard tile. */
document.addEventListener("click", event => {
  const kpiLink = event.target instanceof Element
    ? event.target.closest('[data-service="kpi"]')
    : null;
  if (!kpiLink) return;
  event.preventDefault();
  openKpiPortal();
});

/* ==========================================
   SUPER ADMIN: READ-ONLY KPI CENTER PREVIEW
========================================== */
let kpiPreviewModal = null;
let kpiPreviewFrame = null;
let kpiPreviewStaff = null;
let kpiPreviewOpening = false;

function closeKpiPreviewPortal() {
  if (kpiPreviewModal) kpiPreviewModal.remove();
  kpiPreviewModal = null;
  kpiPreviewFrame = null;
  kpiPreviewStaff = null;
  kpiPreviewOpening = false;
  document.body.style.overflow = "";
  document.removeEventListener("keydown", handleKpiPreviewEscape);
}

function handleKpiPreviewEscape(event) {
  if (event.key === "Escape" && kpiPreviewModal) closeKpiPreviewPortal();
}

async function openKpiPreviewPortal(previewStaff) {
  if (kpiPreviewOpening || kpiPreviewModal) return;
  if (!auth.currentUser || currentGreetingAccount?.role !== "superAdmin") {
    alert("Only an active Super Admin can preview another staff member’s KPI Center.");
    return;
  }
  if (!previewStaff || !previewStaff.staffId) {
    alert("Please select a staff member first.");
    return;
  }

  // New bootstrap design: obtain the signed-in Super Admin token BEFORE
  // creating the Apps Script frame, then pass it in the URL fragment.
  // URL fragments are not sent to Google's servers in HTTP requests and are
  // readable only by the page loaded in that frame. This removes the fragile
  // READY/AUTH postMessage handshake entirely.
  kpiPreviewOpening = true;
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Your sign-in session has ended. Please sign in again.");
    const idToken = await user.getIdToken();
    if (!auth.currentUser || auth.currentUser.uid !== user.uid) {
      throw new Error("Your sign-in session changed. Please reopen the preview.");
    }

    kpiPreviewStaff = {
      staffId: String(previewStaff.staffId).trim().toUpperCase(),
      name: String(previewStaff.name || "Staff Member")
    };

    const overlay = document.createElement("div");
    overlay.id = "lbsKpiPreviewModal";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Staff KPI Center Preview");
    overlay.style.cssText = "position:fixed;inset:0;z-index:100030;background:rgba(15,25,20,.72);display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box";

    const panel = document.createElement("div");
    panel.style.cssText = "width:min(100%,760px);height:min(94vh,950px);height:min(94dvh,950px);background:#f4f8f5;border-radius:18px;overflow:hidden;box-shadow:0 18px 60px rgba(0,0,0,.28);display:flex;flex-direction:column";

    const topbar = document.createElement("div");
    topbar.style.cssText = "height:54px;min-height:54px;flex:0 0 54px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 16px;background:linear-gradient(110deg,#e8f7ee 0%,#d4eee0 100%);color:#123d2b;font:700 15px Arial,sans-serif;box-sizing:border-box;border-bottom:1px solid #c5e3d1";
    const heading = document.createElement("span");
    heading.textContent = "KPI Center — Staff Preview";
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "Close ×";
    close.style.cssText = "border:0;border-radius:6px;padding:8px 13px;background:#c9232b;color:#fff;font:700 13px Arial,sans-serif;white-space:nowrap;cursor:pointer";
    close.addEventListener("click", closeKpiPreviewPortal);
    topbar.append(heading, close);

    const frame = document.createElement("iframe");
    frame.title = "Read-only KPI Center staff preview";
    const bootstrap = encodeURIComponent(JSON.stringify({ idToken, staffId: kpiPreviewStaff.staffId }));
    frame.src = LBS_KPI_PREVIEW_URL + "&staffId=" + encodeURIComponent(kpiPreviewStaff.staffId) + "#auth=" + bootstrap;
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.style.cssText = "width:100%;height:100%;min-height:0;border:0;flex:1;background:#f4f8f5";
    kpiPreviewFrame = frame;
    panel.append(topbar, frame);
    overlay.append(panel);

    if (window.matchMedia("(max-width: 600px)").matches) {
      overlay.style.padding = "0";
      panel.style.width = "100%";
      panel.style.height = "100dvh";
      panel.style.borderRadius = "0";
      topbar.style.height = "52px";
      topbar.style.minHeight = "52px";
      topbar.style.flexBasis = "52px";
      topbar.style.padding = "0 12px";
      topbar.style.fontSize = "14px";
      close.style.padding = "7px 11px";
      close.style.fontSize = "12px";
    }
    overlay.addEventListener("click", event => {
      if (event.target === overlay) closeKpiPreviewPortal();
    });
    document.addEventListener("keydown", handleKpiPreviewEscape);
    kpiPreviewModal = overlay;
    document.body.append(overlay);
    document.body.style.overflow = "hidden";
  } catch (error) {
    kpiPreviewStaff = null;
    kpiPreviewFrame = null;
    alert(error && error.message ? error.message : "Unable to open KPI preview. Please try again.");
  } finally {
    kpiPreviewOpening = false;
  }
}

// No message listener is required for KPI preview authentication.
// The iframe receives its signed-in context through its URL fragment and
// the Apps Script backend independently verifies the Firebase ID token.

/* ==========================================
   ATTENDANCE RECORD
   Mobile-first monthly attendance popup.
   Uses the existing KPI Apps Script project.
========================================== */

const LBS_ATTENDANCE_RECORD_PORTAL_URL =
  "https://script.google.com/macros/s/AKfycbyVDisIlR8jfOuu5grPE7ngrUxDmARsbxEB5drZQyYrb7nkhKIqSO30GbSXYtHUeUTF/exec?view=attendanceRecord";

let attendanceRecordModal = null;
let attendanceRecordFrame = null;
let attendanceRecordOpening = false;
let attendanceRecordPreviewStaff = null;

function closeAttendanceRecordPortal() {
  // Keep the portal document and its verified session alive until sign-out.
  if (attendanceRecordModal) attendanceRecordModal.style.display = "none";
  attendanceRecordOpening = false;
  document.body.style.overflow = "";
  document.removeEventListener("keydown", handleAttendanceRecordEscape);
}

function handleAttendanceRecordEscape(event) {
  if (event.key === "Escape" && attendanceRecordModal) {
    closeAttendanceRecordPortal();
  }
}

function openAttendanceRecordPortal(previewStaff = null) {
  if (attendanceRecordOpening) return;

  if (!auth.currentUser) {
    alert("Please sign in first.");
    return;
  }

  const requestedPreviewId = previewStaff?.staffId || "";
  const cachedPreviewId = attendanceRecordPreviewStaff?.staffId || "";
  if (attendanceRecordModal && requestedPreviewId === cachedPreviewId) {
    attendanceRecordModal.style.display = "flex";
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleAttendanceRecordEscape);
    return;
  }
  if (attendanceRecordModal) {
    attendanceRecordModal.remove();
    attendanceRecordModal = null;
    attendanceRecordFrame = null;
  }

  attendanceRecordOpening = true;
  attendanceRecordPreviewStaff = previewStaff;

  const overlay = document.createElement("div");
  overlay.id = "attendanceRecordModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Attendance Record");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:100001;background:rgba(15,25,20,.72);" +
    "display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box";

  const panel = document.createElement("div");
  panel.style.cssText =
    "width:min(100%,760px);height:min(94vh,950px);height:min(94dvh,950px);" +
    "background:#f4f8f5;border-radius:18px;overflow:hidden;" +
    "box-shadow:0 18px 60px rgba(0,0,0,.28);display:flex;flex-direction:column";

  const topbar = document.createElement("div");
  topbar.style.cssText =
    "height:54px;min-height:54px;flex:0 0 54px;display:flex;align-items:center;" +
    "justify-content:space-between;gap:10px;padding:0 16px;" +
    "background:linear-gradient(110deg,#e8f7ee 0%,#d4eee0 100%);color:#123d2b;" +
    "font:700 15px Arial,sans-serif;box-sizing:border-box;border-bottom:1px solid #c5e3d1";

  const heading = document.createElement("span");
  heading.textContent = "Attendance Record";

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.textContent = "Close ×";
  closeButton.setAttribute("aria-label", "Close Attendance Record");
  closeButton.style.cssText =
    "flex:0 0 auto;border:0;border-radius:999px;padding:8px 13px;" +
    "background:#c9232b;color:#fff;font:700 13px Arial,sans-serif;" +
    "white-space:nowrap;cursor:pointer";
  closeButton.addEventListener("click", closeAttendanceRecordPortal);
  topbar.append(heading, closeButton);

  const frame = document.createElement("iframe");
  frame.id = "attendanceRecordFrame";
  frame.title = "Attendance Record";
  frame.src = previewStaff
    ? LBS_ATTENDANCE_RECORD_PORTAL_URL + "&mode=preview&staffId=" + encodeURIComponent(previewStaff.staffId)
    : LBS_ATTENDANCE_RECORD_PORTAL_URL;
  frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  frame.style.cssText =
    "width:100%;height:100%;min-height:0;border:0;flex:1;background:#f4f8f5";

  attendanceRecordFrame = frame;
  panel.append(topbar, frame);
  overlay.append(panel);

  // Phone-first: use the full available screen with no desktop-style margins.
  if (window.matchMedia("(max-width: 600px)").matches) {
    overlay.style.padding = "0";
    panel.style.width = "100%";
    panel.style.height = "100dvh";
    panel.style.borderRadius = "0";
    topbar.style.height = "52px";
    topbar.style.minHeight = "52px";
    topbar.style.flexBasis = "52px";
    topbar.style.padding = "0 12px";
    topbar.style.fontSize = "14px";
    closeButton.style.padding = "7px 11px";
    closeButton.style.fontSize = "12px";
  }

  overlay.addEventListener("click", event => {
    if (event.target === overlay) closeAttendanceRecordPortal();
  });

  document.addEventListener("keydown", handleAttendanceRecordEscape);
  attendanceRecordModal = overlay;
  document.body.append(overlay);
  document.body.style.overflow = "hidden";
  attendanceRecordOpening = false;
}

/* The portal independently verifies this Firebase token on the server.
   Only Google-hosted Apps Script frames are accepted. */
window.addEventListener("message", async event => {
  if (!attendanceRecordModal || !event.source || !event.data ||
      typeof event.data !== "object") return;

  const host = (() => {
    try { return new URL(event.origin).hostname; }
    catch (_) { return ""; }
  })();

  const isGoogleAppsScriptOrigin =
    host === "script.google.com" ||
    host === "script.googleusercontent.com" ||
    host.endsWith(".googleusercontent.com");

  if (!isGoogleAppsScriptOrigin) return;

  if (event.data.type === "LBS_ATTENDANCE_RECORD_BACK") {
    closeAttendanceRecordPortal();
    return;
  }

  if (event.data.type !== "LBS_ATTENDANCE_RECORD_READY") return;

  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Your sign-in session has ended. Please sign in again.");

    const idToken = await user.getIdToken();
    if (!attendanceRecordModal) return;

    event.source.postMessage(
      {
        type: "LBS_ATTENDANCE_RECORD_AUTH",
        idToken,
        staffId: attendanceRecordPreviewStaff ? attendanceRecordPreviewStaff.staffId : ""
      },
      event.origin
    );
  } catch (error) {
    console.error("Attendance Record authentication handoff failed:", error);
  }
});

/* Open Attendance Record from the dashboard service tile. */
document.addEventListener("click", event => {
  const recordTile = event.target instanceof Element
    ? event.target.closest('[data-service="attendanceRecord"]')
    : null;
  if (!recordTile) return;
  event.preventDefault();
  openAttendanceRecordPortal();
});


/* ==========================================
   LBS PAYSLIP PORTAL
   Separate Apps Script deployment with Firebase token handoff.
========================================== */

const LBS_PAYSLIP_WEB_APP_URL =
  "https://script.google.com/macros/s/AKfycbytH_iETtYopEox8y8nkxgK38mkIsE8N-HHapgTFpWIGkOu62ZBKQIGeWd03ivbnwOmiw/exec";

let payslipModal = null;
let payslipFrame = null;
let payslipOpening = false;
let payslipPreloadStarted = false;

function buildPayslipPortal() {
  if (payslipModal) return;

  const overlay = document.createElement("div");
  overlay.id = "lbsPayslipModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "LBS Payslip");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:100003;background:rgba(15,25,20,.72);" +
    "display:none;align-items:center;justify-content:center;padding:8px;box-sizing:border-box";

  const panel = document.createElement("div");
  panel.style.cssText =
    "width:min(100%,1000px);height:min(95vh,1100px);height:min(95dvh,1100px);" +
    "background:#f4f8f5;border-radius:18px;overflow:hidden;" +
    "box-shadow:0 18px 60px rgba(0,0,0,.28);display:flex;flex-direction:column";

  const topbar = document.createElement("div");
  topbar.style.cssText =
    "height:54px;min-height:54px;flex:0 0 54px;display:flex;align-items:center;" +
    "justify-content:space-between;gap:10px;padding:0 16px;" +
    "background:linear-gradient(110deg,#e8f7ee 0%,#d4eee0 100%);color:#123d2b;" +
    "font:700 15px Arial,sans-serif;box-sizing:border-box;border-bottom:1px solid #c5e3d1";

  const heading = document.createElement("span");
  heading.textContent = "LBS Payslip";

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.textContent = "Close ×";
  closeButton.setAttribute("aria-label", "Close Payslip");
  closeButton.style.cssText =
    "flex:0 0 auto;border:0;border-radius:999px;padding:8px 13px;" +
    "background:#c9232b;color:#fff;font:700 13px Arial,sans-serif;white-space:nowrap;cursor:pointer";
  closeButton.addEventListener("click", closePayslipPortal);
  topbar.append(heading, closeButton);

  const frame = document.createElement("iframe");
  frame.id = "lbsPayslipFrame";
  frame.title = "LBS Payslip Statement";
  frame.src = LBS_PAYSLIP_WEB_APP_URL;
  frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  frame.style.cssText =
    "width:100%;height:100%;min-height:0;border:0;flex:1;background:#f4f8f5";

  payslipFrame = frame;
  panel.append(topbar, frame);
  overlay.append(panel);

  if (window.matchMedia("(max-width: 600px)").matches) {
    overlay.style.padding = "0";
    panel.style.width = "100%";
    panel.style.height = "100dvh";
    panel.style.borderRadius = "0";
    topbar.style.height = "52px";
    topbar.style.minHeight = "52px";
    topbar.style.flexBasis = "52px";
    topbar.style.padding = "0 12px";
    topbar.style.fontSize = "14px";
    closeButton.style.padding = "7px 11px";
    closeButton.style.fontSize = "12px";
  }

  overlay.addEventListener("click", event => {
    if (event.target === overlay) closePayslipPortal();
  });

  payslipModal = overlay;
  document.body.append(overlay);
}

function preloadPayslipPortal() {
  if (payslipPreloadStarted || !auth.currentUser) return;
  payslipPreloadStarted = true;
  buildPayslipPortal();
}

function closePayslipPortal() {
  if (payslipModal) payslipModal.style.display = "none";
  payslipOpening = false;
  document.body.style.overflow = "";
  document.removeEventListener("keydown", handlePayslipEscape);
}

function handlePayslipEscape(event) {
  if (event.key === "Escape" && payslipModal &&
      payslipModal.style.display !== "none") {
    closePayslipPortal();
  }
}

function openPayslipPortal() {
  if (payslipOpening) return;
  if (!auth.currentUser) {
    alert("Please sign in to LBS HR & Payroll first.");
    return;
  }

  payslipOpening = true;
  buildPayslipPortal();
  payslipModal.style.display = "flex";
  document.body.style.overflow = "hidden";
  document.addEventListener("keydown", handlePayslipEscape);
  payslipOpening = false;
}

/* Identify the Payslip document even if Apps Script wraps it in
   one or more Google-hosted nested frames. This avoids relying on a
   redirect-dependent origin string. Only frames inside our Payslip iframe
   are allowed to request the Firebase token. */
function isPayslipFrameWindow(sourceWindow) {
  if (!payslipFrame || !payslipFrame.contentWindow || !sourceWindow) return false;

  const pending = [payslipFrame.contentWindow];
  const visited = new Set();

  while (pending.length) {
    const current = pending.pop();
    if (!current || visited.has(current)) continue;
    if (current === sourceWindow) return true;
    visited.add(current);

    try {
      const count = current.frames.length;
      for (let i = 0; i < count; i++) {
        pending.push(current.frames[i]);
      }
    } catch (_) {
      // Cross-origin frame traversal may be restricted; continue safely.
    }
  }
  return false;
}

window.addEventListener("message", async event => {
  if (!event.data || typeof event.data !== "object" ||
      event.data.type !== "LBS_PAYSLIP_READY") return;

  if (!isPayslipFrameWindow(event.source)) return;

  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Your LBS HR & Payroll session has ended. Please sign in again.");

    const idToken = await user.getIdToken();
    // Re-check the sender is still part of this Payslip frame before sharing.
    if (!isPayslipFrameWindow(event.source)) return;

    event.source.postMessage({ type: "LBS_PAYSLIP_AUTH", idToken }, "*");
  } catch (error) {
    console.error("LBS Payslip authentication handoff failed:", error);
    if (payslipFrame && !document.getElementById("lbsPayslipAuthError")) {
      const message = document.createElement("div");
      message.id = "lbsPayslipAuthError";
      message.textContent = error.message || "Unable to securely connect to LBS Payslip.";
      message.style.cssText =
        "padding:14px;color:#a12622;background:#fff0ef;font:14px Arial,sans-serif";
      payslipFrame.insertAdjacentElement("beforebegin", message);
    }
  }
});

/* Open Payslip from the Staff Services tile. */
document.addEventListener("click", event => {
  const tile = event.target instanceof Element
    ? event.target.closest('[data-service="payslip"]')
    : null;
  if (!tile) return;
  event.preventDefault();
  openPayslipPortal();
});


/* ==========================================
   LBS LEAVE MANAGEMENT PORTAL
   Uses the separate LBS Leave Management Apps Script deployment.
   Only active Super Admin accounts and the two approved Brand Managers can open the manager page.
========================================== */

const LBS_LEAVE_PORTAL_BASE_URL =
  "https://script.google.com/macros/s/AKfycbzKp3SytFRoftgsawVg4VVN-wtzJSnc8zjXzFdokIEStN6rr4K_xqCKYti8Td5CfdVDfQ/exec";

const LBS_LEAVE_MANAGER_EMAILS = [
  "sohanhon.97@gmail.com",
  "lysovannarath001@gmail.com"
];

let leaveModal = null;
let leaveFrame = null;
let leaveBackendWindow = null;
let leaveOpening = false;
let leaveCurrentView = "teacher";

function isAuthorizedLeaveManagerEmail(email) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const signedInEmail = String(auth.currentUser?.email || "").trim().toLowerCase();
  const signedInRole = String(currentGreetingAccount?.role || "")
    .trim().toLowerCase().replace(/[\s_-]/g, "");
  const isSignedInSuperAdmin =
    normalizedEmail !== "" &&
    normalizedEmail === signedInEmail &&
    signedInRole === "superadmin";

  return LBS_LEAVE_MANAGER_EMAILS.includes(normalizedEmail) ||
    isSignedInSuperAdmin;
}

function closeLeavePortal() {
  // Retain the authenticated leave page so returning to it does not reload
  // Apps Script or repeat the same session handshake.
  if (leaveModal) leaveModal.style.display = "none";
  leaveOpening = false;
  document.body.style.overflow = "";
  document.removeEventListener("keydown", handleLeavePortalEscape);
}

function handleLeavePortalEscape(event) {
  if (event.key === "Escape" && leaveModal) closeLeavePortal();
}

function openLeavePortal(requestedView = "auto") {
  if (leaveOpening) return;

  const user = auth.currentUser;
  if (!user) {
    alert("Please sign in to LBS HR & Payroll first.");
    return;
  }

  const isManager = isAuthorizedLeaveManagerEmail(user.email);
  const view = requestedView === "manager" ? "manager" : "teacher";

  if (view === "manager" && !isManager) {
    alert("This leave approval page is available only to authorized Super Admins and Brand Managers.");
    return;
  }

  if (leaveModal && leaveCurrentView === view) {
    leaveModal.style.display = "flex";
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleLeavePortalEscape);
    return;
  }
  if (leaveModal && leaveCurrentView !== view) {
    leaveModal.remove();
    leaveModal = null;
    leaveFrame = null;
    leaveBackendWindow = null;
  }

  leaveOpening = true;
  leaveCurrentView = view;

  const overlay = document.createElement("div");
  overlay.id = "lbsLeaveModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", view === "manager" ? "LBS Leave Approval" : "LBS Leave Request");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:100002;background:rgba(15,25,20,.72);" +
    "display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box";

  const panel = document.createElement("div");
  panel.style.cssText =
    "width:min(100%,900px);height:min(95vh,1000px);height:min(95dvh,1000px);" +
    "background:#f4f8f5;border-radius:18px;overflow:hidden;" +
    "box-shadow:0 18px 60px rgba(0,0,0,.28);display:flex;flex-direction:column";

  const topbar = document.createElement("div");
  topbar.style.cssText =
    "height:54px;min-height:54px;flex:0 0 54px;display:flex;align-items:center;" +
    "justify-content:space-between;gap:10px;padding:0 16px;" +
    "background:linear-gradient(110deg,#e8f7ee 0%,#d4eee0 100%);color:#123d2b;" +
    "font:700 15px Arial,sans-serif;box-sizing:border-box;border-bottom:1px solid #c5e3d1";

  const heading = document.createElement("span");
  heading.textContent = view === "manager" ? "LBS Leave Approval" : "LBS Leave Request";

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.textContent = "Close ×";
  closeButton.setAttribute("aria-label", "Close Leave Management");
  closeButton.style.cssText =
    "flex:0 0 auto;border:0;border-radius:999px;padding:8px 13px;" +
    "background:#c9232b;color:#fff;font:700 13px Arial,sans-serif;white-space:nowrap;cursor:pointer";
  closeButton.addEventListener("click", closeLeavePortal);
  topbar.append(heading, closeButton);

  const frame = document.createElement("iframe");
  frame.id = "lbsLeavePortalFrame";
  frame.title = heading.textContent;
  frame.src = LBS_LEAVE_PORTAL_BASE_URL + (view === "manager" ? "?view=manager" : "?view=teacher");
  frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  frame.style.cssText =
    "width:100%;height:100%;min-height:0;border:0;flex:1;background:#f4f8f5";

  leaveFrame = frame;
  panel.append(topbar, frame);
  overlay.append(panel);

  if (window.matchMedia("(max-width: 600px)").matches) {
    overlay.style.padding = "0";
    panel.style.width = "100%";
    panel.style.height = "100dvh";
    panel.style.borderRadius = "0";
    topbar.style.height = "52px";
    topbar.style.minHeight = "52px";
    topbar.style.flexBasis = "52px";
    topbar.style.padding = "0 12px";
    topbar.style.fontSize = "14px";
    closeButton.style.padding = "7px 11px";
    closeButton.style.fontSize = "12px";
  }

  overlay.addEventListener("click", event => {
    if (event.target === overlay) closeLeavePortal();
  });

  document.addEventListener("keydown", handleLeavePortalEscape);
  leaveModal = overlay;
  document.body.append(overlay);
  document.body.style.overflow = "hidden";
  leaveOpening = false;
}

/* Firebase authentication handoff for the leave request and manager pages. */
window.addEventListener("message", async event => {
  if (!leaveModal || !event.source || !event.data ||
      typeof event.data !== "object") return;

  const host = (() => {
    try { return new URL(event.origin).hostname; }
    catch (_) { return ""; }
  })();

  const isGoogleAppsScriptOrigin =
    host === "script.google.com" ||
    host === "script.googleusercontent.com" ||
    host.endsWith(".googleusercontent.com");

  if (!isGoogleAppsScriptOrigin) return;

  const messageType = String(event.data.type || "");
  const isLeaveReadyMessage = [
    "LBS_LEAVE_READY",
    "LBS_LEAVE_MANAGER_READY",
    "LBS_LEAVE_APPROVAL_READY"
  ].includes(messageType);

  if (!isLeaveReadyMessage) return;

  // Do not hand an approval session to a non-manager, even if they alter the URL.
  if (leaveCurrentView === "manager" &&
      !isAuthorizedLeaveManagerEmail(auth.currentUser && auth.currentUser.email)) {
    closeLeavePortal();
    alert("Your account is not authorized to access Leave Approval.");
    return;
  }

  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Your LBS HR & Payroll session has ended. Please sign in again.");

    const idToken = await user.getIdToken();
    event.source.postMessage(
      { type: "LBS_HR_PAYROLL_AUTH", idToken },
      "*"
    );
    leaveBackendWindow = event.source;
  } catch (error) {
    console.error("LBS Leave authentication handoff failed:", error);
    alert(error.message || "Unable to securely connect to LBS Leave Management.");
  }
});

/* Open Leave Request from the Staff Services tile.
   Managers can also submit their own leave request; approval is a separate tile. */
document.addEventListener("click", event => {
  const leaveTile = event.target instanceof Element
    ? event.target.closest('[data-service="leave"]')
    : null;
  if (!leaveTile) return;
  event.preventDefault();
  openLeavePortal("teacher");
});

/* Open Approve Leave Request from the authorized Management tile. */
document.addEventListener("click", event => {
  const managerTile = event.target instanceof Element
    ? event.target.closest('[data-action="leave-manager"]')
    : null;
  if (!managerTile) return;
  event.preventDefault();
  openLeavePortal("manager");
});

/* Destroy retained service pages on sign-out so another person using the same
   device cannot see the previous staff member's cached information. */
function clearCachedServiceFramesOnSignOut() {
  [kpiManagerModal, kpiModal, kpiPreviewModal, attendanceRecordModal, leaveModal, payslipModal]
    .forEach(modal => { if (modal) modal.remove(); });

  kpiManagerModal = null;
  kpiManagerFrame = null;
  kpiManagerBackendWindow = null;
  kpiModal = null;
  kpiFrame = null;
  kpiBackendWindow = null;
  kpiPreviewModal = null;
  kpiPreviewFrame = null;
  kpiPreviewStaff = null;
  attendanceRecordModal = null;
  attendanceRecordFrame = null;
  attendanceRecordPreviewStaff = null;
  leaveModal = null;
  leaveFrame = null;
  leaveBackendWindow = null;
  leaveCurrentView = "teacher";
  payslipModal = null;
  payslipFrame = null;
  payslipOpening = false;
  payslipPreloadStarted = false;

  if (attendanceQrScanner && attendanceQrRunning) {
    attendanceQrScanner.stop().catch(() => {});
  }
  if (attendanceModal) attendanceModal.remove();
  if (attendancePreloadHost) attendancePreloadHost.remove();
  attendanceModal = null;
  attendanceFrame = null;
  attendanceBackendWindow = null;
  attendancePreloadHost = null;
  attendanceAccountConnected = false;
  attendanceConnectionStarting = false;
  attendanceQrScanner = null;
  attendanceQrRunning = false;
  attendanceQrStarting = false;
  document.body.style.overflow = "";
}
