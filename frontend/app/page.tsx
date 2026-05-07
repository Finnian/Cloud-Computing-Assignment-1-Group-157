"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";

type Song = {
  title: string;
  album: string;
  artist: string;
  year: number;
  artist_image_key?: string;
  image_url?: string;
};

const ROWS_PER_PAGE = 10;

export default function Home() {
  const router = useRouter();

  const [userName, setUserName] = useState("");
  const [email, setEmail] = useState("");

  const [subscriptions, setSubscriptions] = useState<Song[]>([]);
  const [searchResults, setSearchResults] = useState<Song[]>([]);

  const [title, setTitle] = useState("");
  const [album, setAlbum] = useState("");
  const [artist, setArtist] = useState("");
  const [year, setYear] = useState("");

  const [queryMessage, setQueryMessage] = useState("");

  const [subscriptionPage, setSubscriptionPage] = useState(1);
  const [queryPage, setQueryPage] = useState(1);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUserName = localStorage.getItem("user_name");
    const storedEmail = localStorage.getItem("email");

    if (!token || !storedEmail) {
      router.push("/login");
      return;
    }

    setUserName(storedUserName || "");
    setEmail(storedEmail);
    fetchSubscriptions(storedEmail);
  }, [router]);

  async function fetchSubscriptions(userEmail: string) {
    try {
      const response = await axios.get(
        `${process.env.NEXT_PUBLIC_API_URL}/api/music/subscriptions`,
        {
          params: { email: userEmail },
        }
      );

      setSubscriptions(response.data.subscriptions || []);
    } catch {
      setSubscriptions([]);
    }
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user_name");
    localStorage.removeItem("email");
    router.push("/login");
  }

  async function handleQuery() {
    setQueryMessage("");
    setSearchResults([]);
    setQueryPage(1);

    if (!title && !album && !artist && !year) {
      setQueryMessage("At least one field must be completed");
      return;
    }

    try {
      const response = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/api/music/search`,
        {
          title,
          album,
          artist,
          year,
        }
      );

      const songs = response.data.songs || [];
      setSearchResults(songs);

      if (songs.length === 0) {
        setQueryMessage("No result is retrieved. Please query again");
      }
    } catch (error: any) {
      setQueryMessage(
        error.response?.data?.message ||
          "No result is retrieved. Please query again"
      );
    }
  }

  async function handleSubscribe(song: Song) {
    await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/api/music/subscribe`, {
      email,
      song: {
        title: song.title,
        album: song.album,
        artist: song.artist,
        year: song.year,
        artist_image_key: song.artist_image_key,
      },
    });

    await fetchSubscriptions(email);
  }

  async function handleRemove(song: Song) {
    await axios.delete(`${process.env.NEXT_PUBLIC_API_URL}/api/music/subscribe`, {
      data: {
        email,
        title: song.title,
        album: song.album,
        artist: song.artist,
        year: song.year,
      },
    });

    await fetchSubscriptions(email);
  }

  function paginate(items: Song[], page: number) {
    const start = (page - 1) * ROWS_PER_PAGE;
    return items.slice(start, start + ROWS_PER_PAGE);
  }

  function totalPages(items: Song[]) {
    return Math.max(1, Math.ceil(items.length / ROWS_PER_PAGE));
  }

  const visibleSubscriptions = paginate(subscriptions, subscriptionPage);
  const visibleSearchResults = paginate(searchResults, queryPage);

  return (
    <main className="min-h-screen bg-[#111] p-6 text-black">
      <div className="mx-auto max-w-6xl border border-white bg-[#111] p-6">
        <div className="mb-4 bg-blue-300 p-4">
          <div className="flex items-center justify-between bg-blue-100 px-8 py-3">
            <p className="font-semibold text-black">{userName}</p>

            <button
              onClick={handleLogout}
              className="rounded bg-blue-400 px-5 py-2 text-black hover:bg-blue-500"
            >
              Logout
            </button>
          </div>
        </div>

        <section className="mb-4 bg-blue-300 p-4">
          <div className="mx-auto mb-4 w-64 bg-blue-100 py-2 text-center text-black">
            Subscriptions
          </div>

          <div className="overflow-x-auto bg-[#111] p-4">
            <table className="w-full border-collapse text-sm text-white">
              <thead>
                <tr className="bg-blue-100 text-black">
                  <th className="border p-3">Song</th>
                  <th className="border p-3">Album</th>
                  <th className="border p-3">Artist</th>
                  <th className="border p-3">Year</th>
                  <th className="border p-3">Art</th>
                  <th className="border p-3">Remove</th>
                </tr>
              </thead>

              <tbody>
                {subscriptions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="border p-6 text-center text-white">
                      No Subscriptions
                    </td>
                  </tr>
                ) : (
                  visibleSubscriptions.map((song) => (
                    <tr key={`${song.title}-${song.album}-${song.artist}-${song.year}`}>
                      <td className="border p-3 font-semibold">{song.title}</td>
                      <td className="border p-3">{song.album}</td>
                      <td className="border p-3">{song.artist}</td>
                      <td className="border p-3">{song.year}</td>
                      <td className="border p-3">
                        {song.image_url && (
                          <img
                            src={song.image_url}
                            alt={song.artist}
                            className="mx-auto h-12 w-12 object-cover"
                          />
                        )}
                      </td>
                      <td className="border p-3 text-center">
                        <button
                          onClick={() => handleRemove(song)}
                          className="rounded bg-blue-400 px-4 py-2 text-black hover:bg-blue-500"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {subscriptions.length > ROWS_PER_PAGE && (
              <div className="mt-3 flex items-center justify-center gap-4 text-white">
                <button
                  onClick={() =>
                    setSubscriptionPage((page) => Math.max(1, page - 1))
                  }
                  disabled={subscriptionPage === 1}
                  className="text-2xl disabled:opacity-40"
                >
                  ‹
                </button>

                <span>{subscriptionPage}</span>

                <button
                  onClick={() =>
                    setSubscriptionPage((page) =>
                      Math.min(totalPages(subscriptions), page + 1)
                    )
                  }
                  disabled={subscriptionPage === totalPages(subscriptions)}
                  className="text-2xl disabled:opacity-40"
                >
                  ›
                </button>
              </div>
            )}
          </div>
        </section>

        <section className="bg-blue-300 p-4">
          <div className="mx-auto mb-4 w-64 bg-blue-100 py-2 text-center text-black">
            Queries
          </div>

          <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-5">
            <input
              className="rounded border-2 border-blue-500 bg-black p-3 text-white"
              placeholder="Song"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <input
              className="rounded border-2 border-blue-500 bg-black p-3 text-white"
              placeholder="Album"
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
            />

            <input
              className="rounded border-2 border-blue-500 bg-black p-3 text-white"
              placeholder="Artist"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
            />

            <input
              className="rounded border-2 border-blue-500 bg-black p-3 text-white"
              placeholder="Year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />

            <button
              onClick={handleQuery}
              className="rounded bg-blue-400 p-3 text-black hover:bg-blue-500"
            >
              Query
            </button>
          </div>

          {queryMessage && (
            <p className="mb-3 text-center font-semibold text-red-700">
              {queryMessage}
            </p>
          )}

          <div className="overflow-x-auto bg-[#111] p-4">
            <table className="w-full border-collapse text-sm text-white">
              <thead>
                <tr>
                  <th className="border p-3">Song</th>
                  <th className="border p-3">Album</th>
                  <th className="border p-3">Artist</th>
                  <th className="border p-3">Year</th>
                  <th className="border p-3">Art</th>
                  <th className="border p-3">Subscribe</th>
                </tr>
              </thead>

              <tbody>
                {visibleSearchResults.map((song) => (
                  <tr key={`${song.title}-${song.album}-${song.artist}-${song.year}`}>
                    <td className="border p-3 font-semibold">{song.title}</td>
                    <td className="border p-3">{song.album}</td>
                    <td className="border p-3">{song.artist}</td>
                    <td className="border p-3">{song.year}</td>
                    <td className="border p-3">
                      {song.image_url && (
                        <img
                          src={song.image_url}
                          alt={song.artist}
                          className="mx-auto h-12 w-12 object-cover"
                        />
                      )}
                    </td>
                    <td className="border p-3 text-center">
                      <button
                        onClick={() => handleSubscribe(song)}
                        className="rounded bg-blue-400 px-4 py-2 text-black hover:bg-blue-500"
                      >
                        Subscribe
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {searchResults.length > ROWS_PER_PAGE && (
              <div className="mt-3 flex items-center justify-center gap-4 text-white">
                <button
                  onClick={() => setQueryPage((page) => Math.max(1, page - 1))}
                  disabled={queryPage === 1}
                  className="text-2xl disabled:opacity-40"
                >
                  ‹
                </button>

                <span>{queryPage}</span>

                <button
                  onClick={() =>
                    setQueryPage((page) =>
                      Math.min(totalPages(searchResults), page + 1)
                    )
                  }
                  disabled={queryPage === totalPages(searchResults)}
                  className="text-2xl disabled:opacity-40"
                >
                  ›
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}