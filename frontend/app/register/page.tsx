"use client";

import { useState } from "react";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [userName, setUserName] = useState("");
  const [password, setPassword] = useState("");

  const [emailError, setEmailError] = useState("");
  const [userNameError, setUserNameError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [serverError, setServerError] = useState("");

  async function handleRegister() {
    setEmailError("");
    setUserNameError("");
    setPasswordError("");
    setServerError("");

    let hasError = false;

    if (!email) {
      setEmailError("Please enter email");
      hasError = true;
    }

    if (!userName) {
      setUserNameError("Please enter username");
      hasError = true;
    }

    if (!password) {
      setPasswordError("Please enter password");
      hasError = true;
    }

    if (hasError) return;

    try {
      await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/register`, {
        email,
        user_name: userName,
        password,
      });

      router.push("/login");
    } catch (error: any) {
      setServerError(error.response?.data?.message || "Registration failed");
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-100 text-black">
      <div className="w-full max-w-md bg-white p-8 rounded shadow text-black">
        <h1 className="text-2xl font-bold text-center mb-6 text-black">
          Register
        </h1>

        <div className="mb-4">
          <label className="block mb-1 text-black">Email</label>
          <input
            className="w-full border px-3 py-2 rounded text-black bg-white"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {emailError && (
            <p className="text-red-600 text-sm mt-1">{emailError}</p>
          )}
        </div>

        <div className="mb-4">
          <label className="block mb-1 text-black">Username</label>
          <input
            className="w-full border px-3 py-2 rounded text-black bg-white"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
          />
          {userNameError && (
            <p className="text-red-600 text-sm mt-1">{userNameError}</p>
          )}
        </div>

        <div className="mb-4">
          <label className="block mb-1 text-black">Password</label>
          <input
            className="w-full border px-3 py-2 rounded text-black bg-white"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {passwordError && (
            <p className="text-red-600 text-sm mt-1">{passwordError}</p>
          )}
        </div>

        {serverError && (
          <p className="text-red-600 text-center mb-4">{serverError}</p>
        )}

        <button
          onClick={handleRegister}
          className="w-full bg-green-600 text-white py-2 rounded"
        >
          Register
        </button>

        <div className="text-center mt-4">
          <Link href="/login" className="text-blue-600 hover:underline">
            Back to Login
          </Link>
        </div>
      </div>
    </main>
  );
}