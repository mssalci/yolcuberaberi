
import Head from "next/head";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  startAfter,
} from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import { useAuth } from "../context/AuthContext";
import GirisUyari from "../components/GirisUyari";

export default function TaleplerYolculuklar() {
  const [aktifSekme, setAktifSekme] = useState("talepler");
  const [talepler, setTalepler] = useState([]);
  const [yolculuklar, setYolculuklar] = useState([]);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [arama, setArama] = useState("");
  const [filtreli, setFiltreli] = useState(false);
  const { user, loading } = useAuth();

  // TALEPLER
  const fetchTalepler = async () => {
    const q = query(
      collection(db, "talepler"),
      orderBy("tarih", "desc"),
      limit(9)
    );

    const snapshot = await getDocs(q);
    const data = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    setTalepler(data);
    setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
    setHasMore(snapshot.docs.length === 9);
    setFiltreli(false);
  };

  const loadMore = async () => {
    if (!lastDoc) return;

    const q = query(
      collection(db, "talepler"),
      orderBy("tarih", "desc"),
      startAfter(lastDoc),
      limit(9)
    );

    const snapshot = await getDocs(q);
    const data = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    setTalepler((prev) => [...prev, ...data]);
    setLastDoc(snapshot.docs[snapshot.docs.length - 1]);

    if (snapshot.docs.length < 9) setHasMore(false);
  };

  const handleFiltreleTalepler = async (e) => {
    e.preventDefault();

    const kelime = arama.trim().toLowerCase();

    if (!kelime) return fetchTalepler();

    const snapshot = await getDocs(collection(db, "talepler"));

    const data = snapshot.docs
      .map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))
      .filter(
        (talep) =>
          talep.ulke?.toLowerCase().includes(kelime) ||
          talep.sehir?.toLowerCase().includes(kelime)
      );

    setTalepler(data);
    setHasMore(false);
    setFiltreli(true);
  };

  // YOLCULUKLAR
  const fetchYolculuklar = async () => {
    const snapshot = await getDocs(
      query(
        collection(db, "yolculuklar"),
        orderBy("tarih", "desc")
      )
    );

    const data = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    setYolculuklar(data);
    setFiltreli(false);
  };

  const handleFiltreleYolculuklar = async (e) => {
    e.preventDefault();

    const kelime = arama.trim().toLowerCase();

    if (!kelime) return fetchYolculuklar();

    const snapshot = await getDocs(collection(db, "yolculuklar"));

    const data = snapshot.docs
      .map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))
      .filter(
        (y) =>
          y.kalkis?.toLowerCase().includes(kelime) ||
          y.varis?.toLowerCase().includes(kelime)
      );

    setYolculuklar(data);
    setFiltreli(true);
  };

  useEffect(() => {
    if (user && aktifSekme === "talepler") fetchTalepler();
    else if (user) fetchYolculuklar();
  }, [aktifSekme, user]);

  const handleFiltreTemizle = () => {
    setArama("");

    if (aktifSekme === "talepler") fetchTalepler();
    else fetchYolculuklar();
  };

  return (
    <>
      <Head>
        <title>Talepler & Yolculuklar | ALONGET</title>
        <meta
          name="description"
          content="ALONGET üzerindeki talepleri ve yolculukları görüntüleyin."
        />
      </Head>

      <main className="min-h-screen bg-slate-50 px-4 py-8">
        <section className="max-w-6xl mx-auto">

          {/* Başlık */}
          <div className="bg-[#12345A] text-white rounded-2xl p-6 sm:p-8 mb-6 shadow-sm">
            <h1 className="text-2xl sm:text-3xl font-bold">
              Talepler ve Yolculuklar
            </h1>
            <p className="text-blue-100 mt-2 text-sm sm:text-base">
              Paylaşılan talepleri ve yolculukları inceleyin.
            </p>
          </div>

          {/* Sekmeler */}
          <div className="bg-white rounded-2xl p-2 shadow-sm mb-6 flex gap-2">
            <button
              onClick={() => setAktifSekme("talepler")}
              className={`flex-1 px-4 py-3 rounded-xl text-sm sm:text-base font-semibold transition ${
                aktifSekme === "talepler"
                  ? "bg-[#12345A] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Tüm Talepler
            </button>

            <button
              onClick={() => setAktifSekme("yolculuklar")}
              className={`flex-1 px-4 py-3 rounded-xl text-sm sm:text-base font-semibold transition ${
                aktifSekme === "yolculuklar"
                  ? "bg-[#12345A] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              Tüm Yolculuklar
            </button>
          </div>

          {!user && !loading && (
            <div className="bg-white rounded-2xl p-5 shadow-sm">
              <GirisUyari mesaj="Talepleri ve yolculukları görebilmek için giriş yapmalısınız." />
            </div>
          )}

          {user && (
            <>
              {/* Arama ve filtreleme */}
              <form
                onSubmit={
                  aktifSekme === "talepler"
                    ? handleFiltreleTalepler
                    : handleFiltreleYolculuklar
                }
                className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm mb-6 flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  placeholder={
                    aktifSekme === "talepler"
                      ? "Ülke / Şehir"
                      : "Kalkış / Varış"
                  }
                  value={arama}
                  onChange={(e) => setArama(e.target.value)}
                  className="flex-1 min-w-0 border border-slate-200 px-4 py-3 rounded-xl bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
                />

                <button
                  type="submit"
                  className="bg-[#12345A] text-white px-6 py-3 rounded-xl font-semibold hover:bg-[#1b4778] transition"
                >
                  Filtrele
                </button>

                {filtreli && (
                  <button
                    type="button"
                    onClick={handleFiltreTemizle}
                    className="bg-slate-100 text-slate-700 px-6 py-3 rounded-xl font-semibold hover:bg-slate-200 transition"
                  >
                    Temizle
                  </button>
                )}
              </form>

              {/* TALEP KARTLARI */}
              {aktifSekme === "talepler" ? (
                <>
                  {talepler.length === 0 ? (
                    <div className="bg-white rounded-2xl p-8 shadow-sm text-center text-slate-500">
                      Talep bulunamadı.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                      {talepler.map((talep) => (
                        <div
                          key={talep.id}
                          className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm hover:shadow-md transition flex flex-col"
                        >
                          <h3 className="text-lg font-bold text-[#12345A] mb-3 line-clamp-2">
                            {talep.baslik}
                          </h3>

                          <p className="text-sm text-slate-600 mb-4 line-clamp-3 flex-1">
                            {talep.aciklama}
                          </p>

                          <div className="bg-slate-50 rounded-xl p-3 mb-4">
                            <p className="text-sm text-slate-600">
                              <span className="font-semibold text-slate-700">
                                Ülke / Şehir:
                              </span>{" "}
                              {talep.ulke}
                            </p>
                          </div>

                          <Link
                            href={`/talepler/${talep.id}`}
                            className="block text-center bg-[#12345A] text-white px-4 py-3 rounded-xl font-semibold hover:bg-[#1b4778] transition"
                          >
                            Detayları Gör
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}

                  {hasMore && (
                    <div className="text-center mt-8">
                      <button
                        onClick={loadMore}
                        className="bg-white border border-[#12345A] text-[#12345A] px-7 py-3 rounded-xl font-semibold hover:bg-blue-50 transition"
                      >
                        Daha Fazla Yükle
                      </button>
                    </div>
                  )}
                </>
              ) : (
                /* YOLCULUK KARTLARI */
                <>
                  {yolculuklar.length === 0 ? (
                    <div className="bg-white rounded-2xl p-8 shadow-sm text-center text-slate-500">
                      Yolculuk bulunamadı.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                      {yolculuklar.map((y) => (
                        <div
                          key={y.id}
                          className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm hover:shadow-md transition flex flex-col"
                        >
                          <h3 className="text-lg font-bold text-[#12345A] mb-4">
                            Yolculuk
                          </h3>

                          <div className="bg-slate-50 rounded-xl p-4 space-y-3 mb-4 flex-1">
                            <p className="text-sm text-slate-700">
                              <span className="font-semibold">Kalkış:</span>{" "}
                              {y.kalkis}
                            </p>
                            <p className="text-sm text-slate-700">
                              <span className="font-semibold">Varış:</span>{" "}
                              {y.varis}
                            </p>
                            <p className="text-sm text-slate-700">
                              <span className="font-semibold">Tarih:</span>{" "}
                              {y.tarih}
                            </p>
                          </div>

                          <Link
                            href={`/yolculuklar/${y.id}`}
                            className="block text-center bg-[#12345A] text-white px-4 py-3 rounded-xl font-semibold hover:bg-[#1b4778] transition"
                          >
                            Detayları Gör
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
