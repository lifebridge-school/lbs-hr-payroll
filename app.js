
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
  admin: "Brand Manager",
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
      account.role === "brandManager" ||
      account.role === "admin"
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

  /* Management tools will be added later. */
  managementSection.hidden = true;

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


/* =========================================================
   LBSHR WEBSITE ATTENDANCE SCANNER
   Added to the original app.js without changing Firebase
   sign-in, staff verification, dashboard, or other services.
   Camera runs on the LBSHR page; Apps Script handles the form.
========================================================= */

const LBS_ATTENDANCE_WEB_APP_URL =
  "https://script.google.com/macros/s/AKfycbx7Y812hLH-Col6zizrfy7V8yuxtkA1WMa39OQ2E2cKqGLf4NDMvGwFSOwiE6BU3-rs/exec";

let attendanceModal = null;
let attendanceFrame = null;
let attendanceBackendWindow = null;
let attendanceQrScanner = null;
let attendanceQrRunning = false;
let attendanceQrStarting = false;
let attendancePendingQrText = "";
let attendanceOpenInProgress = false;

// Load the QR library in advance so the dashboard click can start the
// camera immediately, without a second click or an intervening download.
const attendanceQrLibraryReady = (function () {
  if (window.Html5Qrcode) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let script = document.getElementById("lbsHtml5QrScript");
    if (script) {
      if (script.dataset.loaded === "true" || window.Html5Qrcode) return resolve();
      script.addEventListener("load", resolve, { once: true });
      script.addEventListener("error", () => reject(new Error("QR scanner library could not load.")), { once: true });
      return;
    }
    script = document.createElement("script");
    script.id = "lbsHtml5QrScript";
    script.src = "https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js";
    script.onload = () => { script.dataset.loaded = "true"; resolve(); };
    script.onerror = () => reject(new Error("QR scanner library could not load. Check your internet connection."));
    document.head.append(script);
  });
})();
attendanceQrLibraryReady.catch(error => console.error("LBS QR library preload failed:", error));

function closeAttendanceScanner() {
  const scanner = attendanceQrScanner;
  attendanceQrScanner = null;
  attendanceQrRunning = false;
  attendanceQrStarting = false;
  if (scanner) {
    try {
      const stopped = scanner.stop();
      if (stopped && typeof stopped.then === "function") {
        stopped.then(() => { try { scanner.clear(); } catch (_) {} }).catch(() => {});
      } else {
        try { scanner.clear(); } catch (_) {}
      }
    } catch (_) {
      try { scanner.clear(); } catch (_) {}
    }
  }
  if (attendanceModal) attendanceModal.remove();
  attendanceModal = null;
  attendanceFrame = null;
  attendanceBackendWindow = null;
  attendancePendingQrText = "";
  attendanceOpenInProgress = false;
  document.body.style.overflow = "";
}

function stopAttendanceCamera() {
  const scanner = attendanceQrScanner;
  if (!scanner) return Promise.resolve();
  attendanceQrScanner = null;
  attendanceQrRunning = false;
  const stopButton = document.getElementById("lbsAttendanceStopCamera");
  if (stopButton) stopButton.style.display = "none";
  try {
    return Promise.resolve(scanner.stop()).catch(() => {}).then(() => {
      try { scanner.clear(); } catch (_) {}
    });
  } catch (_) {
    try { scanner.clear(); } catch (_) {}
    return Promise.resolve();
  }
}

// This function is deliberately NOT async: scanner.start() is invoked
// immediately in the original dashboard click gesture for mobile browsers.
function startAttendanceCamera() {
  if (attendanceQrStarting || attendanceQrRunning || !attendanceModal) return;
  const status = document.getElementById("lbsAttendanceCameraStatus");
  const reader = document.getElementById("lbsParentQrReader");
  const retry = document.getElementById("lbsAttendanceRetryCamera");
  const stopButton = document.getElementById("lbsAttendanceStopCamera");

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (status) status.textContent = "This browser does not allow camera access on this page. Please use the latest Safari or Chrome over HTTPS.";
    if (retry) retry.style.display = "block";
    return;
  }
  if (!window.Html5Qrcode) {
    if (status) status.textContent = "Preparing the QR scanner. Please tap Retry Camera in a moment.";
    if (retry) retry.style.display = "block";
    attendanceQrLibraryReady.then(() => {
      if (attendanceModal && retry) retry.style.display = "none";
    }).catch(error => {
      if (status) status.textContent = error.message || "QR scanner library could not load.";
    });
    return;
  }

  attendanceQrStarting = true;
  if (status) status.textContent = "Opening camera…";
  if (reader) reader.style.display = "block";

  try {
    attendanceQrScanner = new window.Html5Qrcode("lbsParentQrReader", {
      // Let the library use its complete supported decoder set. Restricting
      // formats can silently prevent decoding if the format enum is missing.
      verbose: false
    });

    // IMPORTANT: call start immediately, before awaiting anything else.
    // No qrbox is specified: html5-qrcode scans the FULL camera frame.
    // This avoids clipping the QR on phones and dense printed campus codes.
    const startPromise = attendanceQrScanner.start(
      { facingMode: { ideal: "environment" } },
      {
        fps: 12,
        disableFlip: false
      },
      decodedText => {
        const qrText = String(decodedText || "").trim();
        if (status) status.textContent = "QR detected. Checking that it is an official LBS attendance code…";
        if (!qrText.startsWith("LBSATTEND|")) {
          if (status) status.textContent = "A QR code was detected, but it is not an LBS attendance QR code. Please use the official campus QR code.";
          console.warn("LBS scanner decoded a non-attendance QR code:", qrText);
          return;
        }
        attendancePendingQrText = qrText;
        stopAttendanceCamera().then(() => {
          if (attendanceBackendWindow) {
            attendanceBackendWindow.postMessage({ type: "LBSHR_QR_SCANNED", qrText }, "*");
            attendancePendingQrText = "";
            if (status) status.textContent = "QR code scanned. Complete the attendance form below.";
          } else if (status) {
            status.textContent = "QR scanned. Finishing secure account connection…";
          }
        });
      },
      errorMessage => {
        // html5-qrcode reports ordinary no-decode frames here too. Keep the
        // message quiet unless verbose diagnostics are needed in the console.
      }
    );

    startPromise.then(() => {
      attendanceQrStarting = false;
      attendanceQrRunning = true;
      if (stopButton) stopButton.style.display = "block";
      if (retry) retry.style.display = "none";
      if (status) status.textContent = "Camera is active. Point it at the LBS attendance QR code.";
    }).catch(error => {
      attendanceQrStarting = false;
      attendanceQrRunning = false;
      attendanceQrScanner = null;
      if (reader) reader.style.display = "none";
      if (retry) retry.style.display = "block";
      const detail = error && error.name ? `${error.name}: ${error.message || "Camera could not start."}` : String(error);
      if (status) status.textContent = detail;
      console.error("LBS attendance camera error:", error);
    });
  } catch (error) {
    attendanceQrStarting = false;
    attendanceQrScanner = null;
    if (reader) reader.style.display = "none";
    if (retry) retry.style.display = "block";
    if (status) status.textContent = error.message || "Camera could not start.";
    console.error("LBS attendance camera error:", error);
  }
}

function showAttendanceScanner() {
  if (attendanceOpenInProgress || attendanceModal) return;
  if (!auth.currentUser) {
    alert("Please sign in to your LBSHR account first.");
    return;
  }
  attendanceOpenInProgress = true;

  const overlay = document.createElement("div");
  overlay.id = "lbsAttendanceModal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "LBS Staff Attendance Scanner");
  overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(15,25,20,.72);display:flex;align-items:center;justify-content:center;padding:10px;box-sizing:border-box";

  const panel = document.createElement("div");
  panel.style.cssText = "position:relative;width:min(100%,620px);height:min(94vh,900px);background:#f4f8f5;border-radius:16px;overflow:hidden;box-shadow:0 18px 60px rgba(0,0,0,.28);display:flex;flex-direction:column";

  const topbar = document.createElement("div");
  topbar.style.cssText = "height:50px;flex:0 0 50px;display:flex;align-items:center;justify-content:space-between;padding:0 14px;background:#176b42;color:#fff;font:600 15px Arial,sans-serif;box-sizing:border-box";
  const heading = document.createElement("span");
  heading.textContent = "LBS Staff Attendance";
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.textContent = "Close ✕";
  closeButton.style.cssText = "border:0;border-radius:7px;padding:8px 11px;background:rgba(255,255,255,.16);color:#fff;font:600 13px Arial,sans-serif;cursor:pointer";
  closeButton.addEventListener("click", closeAttendanceScanner);
  topbar.append(heading, closeButton);

  const cameraPanel = document.createElement("div");
  cameraPanel.style.cssText = "flex:0 0 auto;padding:10px 14px;background:#f4f8f5;border-bottom:1px solid #dce7df";
  const cameraTitle = document.createElement("div");
  cameraTitle.textContent = "1. Scan the attendance QR code";
  cameraTitle.style.cssText = "font:700 14px Arial,sans-serif;color:#105333;margin-bottom:7px";
  const reader = document.createElement("div");
  reader.id = "lbsParentQrReader";
  reader.style.cssText = "display:none;width:100%;height:clamp(190px,34vh,290px);aspect-ratio:4/3;overflow:hidden;border-radius:10px;background:#111;position:relative";
  const cameraStyles = document.createElement("style");
  cameraStyles.textContent = "#lbsParentQrReader video{display:block!important;width:100%!important;height:100%!important;object-fit:contain!important;background:#111}#lbsParentQrReader canvas{max-width:100%!important}";
  cameraPanel.append(cameraTitle, reader);
  const cameraStatus = document.createElement("div");
  cameraStatus.id = "lbsAttendanceCameraStatus";
  cameraStatus.textContent = "Opening camera…";
  cameraStatus.style.cssText = "font:13px Arial,sans-serif;color:#52645a;background:#fff;border-radius:8px;padding:8px 10px;margin-top:7px";
  const retryButton = document.createElement("button");
  retryButton.id = "lbsAttendanceRetryCamera";
  retryButton.type = "button";
  retryButton.textContent = "Retry Camera";
  retryButton.style.cssText = "display:none;width:100%;border:0;border-radius:9px;padding:9px;background:#176b42;color:#fff;font:700 14px Arial,sans-serif;cursor:pointer;margin-top:7px";
  retryButton.addEventListener("click", startAttendanceCamera);
  const stopButton = document.createElement("button");
  stopButton.id = "lbsAttendanceStopCamera";
  stopButton.type = "button";
  stopButton.textContent = "Stop Camera";
  stopButton.style.cssText = "display:none;width:100%;border:1px solid #dce7df;border-radius:9px;padding:8px;background:#edf5ef;color:#105333;font:700 13px Arial,sans-serif;cursor:pointer;margin-top:7px";
  stopButton.addEventListener("click", stopAttendanceCamera);
  cameraPanel.append(cameraStatus, retryButton, stopButton, cameraStyles);

  const frame = document.createElement("iframe");
  frame.title = "LBS attendance form";
  frame.setAttribute("allow", "camera; microphone; autoplay");
  frame.referrerPolicy = "no-referrer";
  frame.style.cssText = "width:100%;min-height:260px;border:0;flex:1;background:#f4f8f5";
  // Establish the authentication channel on iframe load as well as READY.
  // Apps Script can redirect the iframe during startup, so relying on a
  // single early READY message can leave the embedded form stuck waiting.
  frame.addEventListener("load", () => {
    if (!attendanceModal || !auth.currentUser) return;
    const target = frame.contentWindow;
    attendanceBackendWindow = target;
    auth.currentUser.getIdToken().then(idToken => {
      if (attendanceModal && attendanceFrame === frame && target) {
        target.postMessage({ type: "LBSHR_AUTH", idToken }, "*");
        if (attendancePendingQrText) {
          target.postMessage({ type: "LBSHR_QR_SCANNED", qrText: attendancePendingQrText }, "*");
          attendancePendingQrText = "";
        }
      }
    }).catch(error => {
      console.error("Attendance authentication handoff failed:", error);
      const status = document.getElementById("lbsAttendanceCameraStatus");
      if (status) status.textContent = "Unable to connect your LBSHR sign-in. Please reopen attendance.";
    });
  });
  frame.src = LBS_ATTENDANCE_WEB_APP_URL;

  panel.append(topbar, cameraPanel, frame);
  overlay.append(panel);
  overlay.addEventListener("click", event => {
    if (event.target === overlay) closeAttendanceScanner();
  });
  document.addEventListener("keydown", function attendanceEscapeHandler(event) {
    if (event.key === "Escape" && attendanceModal) {
      closeAttendanceScanner();
      document.removeEventListener("keydown", attendanceEscapeHandler);
    }
  });

  attendanceModal = overlay;
  attendanceFrame = frame;
  document.body.append(overlay);
  document.body.style.overflow = "hidden";
  attendanceOpenInProgress = false;

  // The same dashboard click opens the modal AND starts the camera.
  // The QR library is preloaded so start() can be called in this gesture.
  if (window.Html5Qrcode) {
    startAttendanceCamera();
  } else {
    const status = document.getElementById("lbsAttendanceCameraStatus");
    if (status) status.textContent = "Preparing camera…";
    attendanceQrLibraryReady.then(() => {
      if (attendanceModal) startAttendanceCamera();
    }).catch(error => {
      if (status) status.textContent = error.message || "QR scanner library could not load.";
      const retry = document.getElementById("lbsAttendanceRetryCamera");
      if (retry) retry.style.display = "block";
    });
  }
}

// Secure handoff: only accept messages from this modal's Apps Script frame.
window.addEventListener("message", async event => {
  if (!attendanceFrame || !attendanceModal || event.source !== attendanceFrame.contentWindow || !event.data || typeof event.data !== "object") return;
  const host = (() => { try { return new URL(event.origin).hostname; } catch (_) { return ""; } })();
  if (!(host === "script.google.com" || host.endsWith(".googleusercontent.com"))) return;

  if (event.data.type === "LBS_ATTENDANCE_READY") {
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Your LBSHR session has ended. Please sign in again.");
      attendanceBackendWindow = event.source;
      const idToken = await user.getIdToken();
      if (!attendanceModal || !attendanceBackendWindow) return;
      attendanceBackendWindow.postMessage({ type: "LBSHR_AUTH", idToken }, "*");
      if (attendancePendingQrText) {
        attendanceBackendWindow.postMessage({ type: "LBSHR_QR_SCANNED", qrText: attendancePendingQrText }, "*");
        attendancePendingQrText = "";
      }
      const status = document.getElementById("lbsAttendanceCameraStatus");
      if (status && !attendanceQrRunning) status.textContent = "LBSHR account connected. Camera is ready.";
    } catch (error) {
      console.error("Attendance authentication handoff failed:", error);
      const status = document.getElementById("lbsAttendanceCameraStatus");
      if (status) status.textContent = error.message || "Unable to verify your LBSHR account.";
    }
  }
});

// Match the actual dashboard tile ID in the original LBSHR index.html,
// and also support the data-service attribute used by the newer markup.
function handleLbsAttendanceTileClick(event) {
  const target = event.target instanceof Element ? event.target.closest("#attendanceService, [data-service='attendance']") : null;
  if (!target) return;
  event.preventDefault();
  event.stopPropagation();
  showAttendanceScanner();
}
document.addEventListener("click", handleLbsAttendanceTileClick, true);
document.addEventListener("keydown", event => {
  if ((event.key === "Enter" || event.key === " ") && event.target instanceof Element && event.target.closest("#attendanceService")) {
    event.preventDefault();
    showAttendanceScanner();
  }
}, true);
