import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBKAFDG74iXfRhtM5Sil0Ew0KmzRaJe32M",
  authDomain: "hostel-hms-57f33.firebaseapp.com",
  projectId: "hostel-hms-57f33",
  storageBucket: "hostel-hms-57f33.firebasestorage.app",
  messagingSenderId: "204625223687",
  appId: "1:204625223687:web:af6174422fa472641e4aa2",
  measurementId: "G-XB1LPHGFPH"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Google Auth Provider
export const googleProvider = new GoogleAuthProvider();

// Configure Google provider
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

// Initialize Analytics (optional - only in browser environment)
export const analytics = typeof window !== 'undefined' ? getAnalytics(app) : null;
