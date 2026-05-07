"use client";

import { useState } from "react";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [serverError, setServerError] = useState("");

  async function handleLogin() {
    setEmailError("");
    setPasswordError("");
    setServerError("");

    let hasError = false;

    if (!email) {
      setEmailError("Please enter email");
      hasError = true;
    }

    if (!password) {
      setPasswordError("Please enter password");
      hasError = true;
    }

    if (hasError) return;

    try {
      const response = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/api/auth/login`,
        { email, password }
      );

      localStorage.setItem("token", response.data.token);
      localStorage.setItem("user_name", response.data.user_name);
      localStorage.setItem("email", response.data.email);

      router.push("/");
    } catch (error: any) {
      setServerError(
        error.response?.data?.message || "email or password is incorrect"
      );
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-100 text-black">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow text-black">
        <h1 className="text-2xl font-bold mb-6 text-center text-black">
          Login
        </h1>

        <div className="mb-4">
          <label className="block mb-1 font-medium text-black">Email</label>
          <input
            className="w-full border rounded px-3 py-2 text-black bg-white"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {emailError && (
            <p className="text-red-600 text-sm mt-1">{emailError}</p>
          )}
        </div>

        <div className="mb-4">
          <label className="block mb-1 font-medium text-black">Password</label>
          <input
            className="w-full border rounded px-3 py-2 text-black bg-white"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {passwordError && (
            <p className="text-red-600 text-sm mt-1">{passwordError}</p>
          )}
        </div>

        <div className="mb-4 text-center">
          <Link href="/register" className="text-blue-600 hover:underline">
            Register
          </Link>
        </div>

        {serverError && (
          <p className="text-red-600 text-sm mb-4 text-center">
            {serverError}
          </p>
        )}

        <button
          onClick={handleLogin}
          className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
        >
          Login
        </button>
      </div>
    </main>
  );
}