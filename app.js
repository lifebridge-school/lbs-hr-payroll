
/* ==========================================
   LBS HR & PAYROLL
   Firebase Authentication & Staff Access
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
   SIGN OUT HELPER
========================================== */

async function denyAccess(message) {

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

      if (account.role === "receptionist") {

        if (
          account.employeeType !== "receptionist" ||
          !isApprovedReceptionist(staff.staffId, email)
        ) {
          throw new Error(
            "Your Receptionist account is not authorized. Please contact an LBS administrator."
          );
        }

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

  /* DETERMINE STAFF TYPE */

  const receptionist =
    isApprovedReceptionist(staff.staffId, email);

  const role = receptionist
    ? "receptionist"
    : "teacher";

  const employeeType = receptionist
    ? "receptionist"
    : "teacher";

  /* CREATE ACCOUNT */

  const newAccount = {
    email: user.email,
    role: role,
    employeeType: employeeType,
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
   ACCOUNT STATUS DISPLAY
========================================== */

function displayAccount(user, account) {

  const oldStatus =
    document.getElementById("accountStatus");

  if (oldStatus) {
    oldStatus.remove();
  }

  loginButton.style.display = "none";

  const status = document.createElement("div");
  status.id = "accountStatus";
  status.style.marginTop = "18px";

  const accountText = document.createElement("p");

  accountText.textContent =
    "Signed in as: " + user.email;

  accountText.style.fontSize = "13px";
  accountText.style.marginBottom = "10px";

  const roleText = document.createElement("p");

  roleText.textContent =
    "Account role: " +
    (roleLabels[account.role] || account.role);

  roleText.style.fontSize = "13px";
  roleText.style.marginBottom = "10px";
  roleText.style.fontWeight = "bold";
  roleText.style.color = "#176b42";

  const successText = document.createElement("p");

  successText.textContent =
    "Your LBS account has been verified successfully.";

  successText.style.fontSize = "13px";
  successText.style.lineHeight = "1.6";
  successText.style.marginBottom = "14px";
  successText.style.color = "#176b42";

  const logoutButton = document.createElement("button");

  logoutButton.textContent = "Sign out";
  logoutButton.className = "google-login-btn";

  logoutButton.addEventListener("click", async () => {

    try {
      await signOut(auth);

      showMessage(
        "You have signed out successfully.",
        "success"
      );

    } catch (error) {

      showMessage(
        "Unable to sign out: " + error.message,
        "error"
      );

    }

  });

  status.appendChild(accountText);
  status.appendChild(roleText);
  status.appendChild(successText);
  status.appendChild(logoutButton);

  loginCard.appendChild(status);
}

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
   AUTHENTICATION STATE
========================================== */

let checkingUser = false;

onAuthStateChanged(auth, async (user) => {

  const existingStatus =
    document.getElementById("accountStatus");

  if (existingStatus) {
    existingStatus.remove();
  }

  if (!user) {

    loginButton.style.display = "flex";
    checkingUser = false;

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

    displayAccount(user, account);

    showMessage(
      "Access verified successfully.",
      "success"
    );

    console.log("Verified account:", {
      uid: user.uid,
      email: user.email,
      role: account.role,
      employeeType: account.employeeType || null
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
