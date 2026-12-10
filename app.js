
/* ==========================================
   LBS HR & PAYROLL
   Firebase Google Authentication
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

/* ==========================================
   FIREBASE CONFIGURATION
   Use the exact values from Firebase Console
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
const provider = new GoogleAuthProvider();

provider.setCustomParameters({
  prompt: "select_account"
});

/* ==========================================
   PAGE ELEMENTS
========================================== */

const loginButton =
  document.getElementById("googleLoginBtn");

const loginMessage =
  document.getElementById("loginMessage");

const loginCard =
  document.querySelector(".login-card");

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
   GOOGLE SIGN-IN
========================================== */

loginButton.addEventListener("click", async () => {

  try {
    loginButton.disabled = true;

    showMessage("Connecting to Google...");

    const result = await signInWithPopup(
      auth,
      provider
    );

    const user = result.user;

    showMessage(
      "Google sign-in successful. Checking staff access...",
      "success"
    );

    console.log("Signed-in user:", user.uid);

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
   AUTHENTICATION STATE
========================================== */

onAuthStateChanged(auth, (user) => {

  let existingStatus =
    document.getElementById("accountStatus");

  if (existingStatus) {
    existingStatus.remove();
  }

  if (!user) {
    loginButton.style.display = "flex";
    return;
  }

  loginButton.style.display = "none";

  const status = document.createElement("div");
  status.id = "accountStatus";
  status.style.marginTop = "18px";

  const accountText = document.createElement("p");
  accountText.textContent =
    "Signed in as: " + (user.email || "Google account");

  accountText.style.fontSize = "13px";
  accountText.style.marginBottom = "12px";

  const pendingText = document.createElement("p");
  pendingText.textContent =
    "Your Google identity is verified. Staff access must still be approved by an LBS administrator.";

  pendingText.style.fontSize = "13px";
  pendingText.style.lineHeight = "1.6";
  pendingText.style.color = "#176b42";
  pendingText.style.marginBottom = "14px";

  const logoutButton = document.createElement("button");
  logoutButton.textContent = "Sign out";
  logoutButton.className = "google-login-btn";

  logoutButton.addEventListener("click", async () => {
    try {
      await signOut(auth);
      showMessage("You have signed out successfully.", "success");
    } catch (error) {
      showMessage("Unable to sign out: " + error.message, "error");
    }
  });

  status.appendChild(accountText);
  status.appendChild(pendingText);
  status.appendChild(logoutButton);

  loginCard.appendChild(status);

});
