
import { useEffect, useState } from "react";
import { auth, db } from "../../firebase/firebaseConfig";
import {
  collection,
  getDocs,
  query,
  where,
  doc,
  deleteDoc,
  getDoc,
} from "firebase/firestore";
import Link from "next/link";
import GirisUyari from "../../components/GirisUyari";

export default function Taleplerim() {
  const [user, setUser] = useState(null);
  const [kontrolEdildi, setKontrolEdildi] = useState(false);
  const [talepler, setTalepler] = useState([]);
  const [yolculuklar, setYolculuklar] = useState([]);
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((usr) => {
      setUser(usr);
      setKontrolEdildi(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    setYukleniyor(true);

    const fetchData = async () => {
      try {
        const talepSnap = await getDocs(
          query(
            collection(db, "talepler"),
            where("kullaniciId", "==", user.uid)
          )
        );

        const taleplerArr = [];

        for (const talepDoc of talepSnap.docs) {
          const talepData = talepDoc.data();

          const teklifSnap = await getDocs(
            query(
              collection(db, "teklifler"),
              where("talepId", "==", talepDoc.id)
            )
          );

          const teklifler = await Promise.all(
            teklifSnap.docs.map(async (teklifDoc) => {
              const esSnap = await getDocs(
                query(
                  collection(db, "eslesmeler"),
                  where("teklifId", "==", teklifDoc.id)
                )
              );

              const teklifData = teklifDoc.data();
              const eslesme = esSnap.docs[0]?.data();

              const teklifVerenId =
                eslesme?.teklifVerenId || teklifData.teklifVerenId;

              let teklifVerenAd = "Bilinmiyor";

              if (teklifVerenId) {
                const kullaniciSnap = await getDoc(
                  doc(db, "kullanicilar", teklifVerenId)
                );

                if (kullaniciSnap.exists()) {
                  teklifVerenAd =
                    kullaniciSnap.data().adSoyad || "Bilinmiyor";
                }
              }

              return {
                id: teklifDoc.id,
                ...teklifData,
                teklifVerenAd,
                eslesmeId: esSnap.docs[0]?.id || null,
              };
            })
          );

          taleplerArr.push({
            id: talepDoc.id,
            ...talepData,
            teklifler,
          });
        }

        const yolculukSnap = await getDocs(
          query(
            collection(db, "yolculuklar"),
            where("kullaniciId", "==", user.uid)
          )
        );

        const yolculuklarArr = [];

        for (const yolculukDoc of yolculukSnap.docs) {
          const yolculukData = yolculukDoc.data();

          const teklifSnap = await getDocs(
            query(
              collection(db, "teklifler"),
              where("yolculukId", "==", yolculukDoc.id)
            )
          );

          const teklifler = await Promise.all(
            teklifSnap.docs.map(async (teklifDoc) => {
              const esSnap = await getDocs(
                query(
                  collection(db, "eslesmeler"),
                  where("teklifId", "==", teklifDoc.id)
                )
              );

              const teklifData = teklifDoc.data();
              const eslesme = esSnap.docs[0]?.data();

              const teklifVerenId =
                eslesme?.teklifVerenId || teklifData.teklifVerenId;

              let teklifVerenAd = "Bilinmiyor";

              if (teklifVerenId) {
                const kullaniciSnap = await getDoc(
                  doc(db, "kullanicilar", teklifVerenId)
                );

                if (kullaniciSnap.exists()) {
                  teklifVerenAd =
                    kullaniciSnap.data().adSoyad || "Bilinmiyor";
                }
              }

              return {
                id: teklifDoc.id,
                ...teklifData,
                teklifVerenAd,
                eslesmeId: esSnap.docs[0]?.id || null,
              };
            })
          );

          let yolculukSahibiAdSoyad = "Bilinmiyor";

          if (yolculukData.kullaniciId) {
            const kullaniciSnap = await getDoc(
              doc(db, "kullanicilar", yolculukData.kullaniciId)
            );

            if (kullaniciSnap.exists()) {
              yolculukSahibiAdSoyad =
                kullaniciSnap.data().adSoyad || "Bilinmiyor";
            }
          }

          yolculuklarArr.push({
            id: yolculukDoc.id,
            ...yolculukData,
            yolculukSahibiAdSoyad,
            teklifler,
          });
        }

        setTalepler(taleplerArr);
        setYolculuklar(yolculuklarArr);
      } catch (err) {
        console.error("Veri çekme hatası:", err);
      } finally {
        setYukleniyor(false);
      }
    };

    fetchData();
  }, [user]);

  const silItem = async (itemType, itemId) => {
    if (
      !confirm(
        `Bu ${itemType} ve ilişkili teklifleri silmek istediğinize emin misiniz?`
      )
    )
      return;

    try {
      const teklifQuery = query(
        collection(db, "teklifler"),
        where(
          itemType === "talep" ? "talepId" : "yolculukId",
          "==",
          itemId
        )
      );

      const teklifSnap = await getDocs(teklifQuery);

      for (const teklifDoc of teklifSnap.docs) {
        const eslesmeSnap = await getDocs(
          query(
            collection(db, "eslesmeler"),
            where("teklifId", "==", teklifDoc.id)
          )
        );

        for (const eslesmeDoc of eslesmeSnap.docs) {
          const mesajlarSnap = await getDocs(
            collection(db, "chat", eslesmeDoc.id, "messages")
          );

          for (const mesajDoc of mesajlarSnap.docs) {
            await deleteDoc(mesajDoc.ref);
          }

          await deleteDoc(doc(db, "eslesmeler", eslesmeDoc.id));
        }

        await deleteDoc(doc(db, "teklifler", teklifDoc.id));
      }

      await deleteDoc(
        doc(
          db,
          itemType === "talep" ? "talepler" : "yolculuklar",
          itemId
        )
      );

      if (itemType === "talep") {
        setTalepler((prev) => prev.filter((t) => t.id !== itemId));
      } else {
        setYolculuklar((prev) => prev.filter((y) => y.id !== itemId));
      }

      alert(
        `${itemType.charAt(0).toUpperCase() + itemType.slice(1)} ve ilişkili teklifler silindi.`
      );
    } catch (err) {
      console.error("Silme hatası:", err);
      alert("Silme işlemi sırasında hata oluştu.");
    }
  };

  if (!kontrolEdildi) return null;
  if (!user) return <GirisUyari />;

  const kartStili =
    "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3";

  const bilgiStili =
    "rounded-xl bg-slate-50 border border-slate-100 p-3 text-sm text-slate-700";

  const bolumBaslikStili =
    "text-xl font-bold text-[#12345A] mb-4";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 rounded-2xl bg-[#12345A] p-6 text-white shadow-md">
          <h1 className="text-2xl font-bold">
            Taleplerim & Yolculuklarım
          </h1>
          <p className="mt-2 text-sm text-blue-100">
            Oluşturduğunuz talepleri, yolculukları ve gelen teklifleri buradan takip edebilirsiniz.
          </p>
        </div>

        {yukleniyor ? (
          <div className="rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm">
            Yükleniyor...
          </div>
        ) : (
          <>
            <section className="mb-10">
              <h2 className={bolumBaslikStili}>Taleplerim</h2>

              {talepler.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-500">
                  Henüz talebiniz bulunmamaktadır.
                </div>
              ) : (
                <ul className="space-y-4">
                  {talepler.map((talep) => (
                    <li key={talep.id} className={kartStili}>
                      <div className="border-b border-slate-100 pb-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                          Talep
                        </p>
                        <h3 className="mt-1 text-lg font-bold text-[#12345A]">
                          {talep.baslik || "-"}
                        </h3>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className={bilgiStili}>
                          <p className="mb-1 font-semibold text-slate-500">
                            Açıklama
                          </p>
                          <p>{talep.aciklama || "-"}</p>
                        </div>

                        <div className={bilgiStili}>
                          <p className="mb-1 font-semibold text-slate-500">
                            Bütçe
                          </p>
                          <p className="font-semibold text-[#12345A]">
                            {talep.butce ? `₺${talep.butce}` : "-"}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-4">
                        <p className="mb-3 font-semibold text-[#12345A]">
                          Teklif Verenler
                        </p>

                        {talep.teklifler.length === 0 ? (
                          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
                            Teklif yok.
                          </p>
                        ) : (
                          <ul className="space-y-3">
                            {talep.teklifler.map((teklif) => (
                              <li
                                key={teklif.id}
                                className="rounded-xl border border-blue-100 bg-blue-50/60 p-4"
                              >
                                <div className="space-y-1 text-sm text-slate-600">
                                  <p className="font-semibold text-slate-800">
                                    Fiyat: ₺{teklif.fiyat ?? "-"}
                                  </p>
                                  <p>
                                    Teklif Veren: {teklif.teklifVerenAd || "Bilinmiyor"}
                                  </p>
                                  <p>
                                    Teslim Tarihi: {teklif.tarih || "-"}
                                  </p>
                                  <p>
                                    Not: {teklif.not || "-"}
                                  </p>
                                </div>

                                {teklif.eslesmeId ? (
                                  <Link
                                    href={`/chat/${teklif.eslesmeId}`}
                                    className="mt-3 inline-block rounded-xl bg-[#12345A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1b4777]"
                                  >
                                    Sohbete Git
                                  </Link>
                                ) : (
                                  <span className="mt-3 inline-block text-xs text-slate-500">
                                    Henüz eşleşme oluşturulmamış.
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="border-t border-slate-100 pt-3">
                        <button
                          onClick={() => silItem("talep", talep.id)}
                          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                        >
                          Talebi Sil
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h2 className={bolumBaslikStili}>Yolculuklarım</h2>

              {yolculuklar.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-500">
                  Henüz yolculuğunuz bulunmamaktadır.
                </div>
              ) : (
                <ul className="space-y-4">
                  {yolculuklar.map((yolculuk) => (
                    <li key={yolculuk.id} className={kartStili}>
                      <div className="border-b border-slate-100 pb-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                          Yolculuk
                        </p>
                        <h3 className="mt-1 text-lg font-bold text-[#12345A]">
                          {yolculuk.kalkis || "-"} → {yolculuk.varis || "-"}
                        </h3>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-white p-5">
                        <h2 className="text-lg font-semibold text-[#12345A] mb-4">
                          Yolculuk Bilgileri
                        </h2>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="bg-slate-50 rounded-xl p-4">
                            <p className="text-xs text-slate-500 mb-1">
                              Kalkış
                            </p>
                            <p className="font-medium text-slate-800">
                              {yolculuk.kalkis || "-"}
                            </p>
                          </div>

                          <div className="bg-slate-50 rounded-xl p-4">
                            <p className="text-xs text-slate-500 mb-1">
                              Varış
                            </p>
                            <p className="font-medium text-slate-800">
                              {yolculuk.varis || "-"}
                            </p>
                          </div>

                          <div className="bg-slate-50 rounded-xl p-4">
                            <p className="text-xs text-slate-500 mb-1">
                              Tarih
                            </p>
                            <p className="font-medium text-slate-800">
                              {yolculuk.tarih || "-"}
                            </p>
                          </div>

                          <div className="bg-slate-50 rounded-xl p-4">
                            <p className="text-xs text-slate-500 mb-1">
                              Yolculuk Sahibi
                            </p>
                            <p className="font-medium text-slate-800">
                              {yolculuk.yolculukSahibiAdSoyad || "Bilinmiyor"}
                            </p>
                          </div>
                        </div>

                        <div className="bg-slate-50 rounded-xl p-4 mt-3">
                          <p className="text-xs text-slate-500 mb-1">
                            Not
                          </p>
                          <p className="text-slate-800 whitespace-pre-wrap">
                            {yolculuk.not || "-"}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-4">
                        <p className="mb-3 font-semibold text-[#12345A]">
                          Teklif Verenler
                        </p>

                        {yolculuk.teklifler.length === 0 ? (
                          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
                            Teklif yok.
                          </p>
                        ) : (
                          <ul className="space-y-3">
                            {yolculuk.teklifler.map((teklif) => (
                              <li
                                key={teklif.id}
                                className="rounded-xl border border-blue-100 bg-blue-50/60 p-4"
                              >
                                <div className="space-y-1 text-sm text-slate-600">
                                  <p className="font-semibold text-slate-800">
                                    Fiyat: ₺{teklif.fiyat ?? "-"}
                                  </p>
                                  <p>
                                    Teklif Veren: {teklif.teklifVerenAd || "Bilinmiyor"}
                                  </p>
                                  <p>
                                    Teslim Tarihi: {teklif.tarih || "-"}
                                  </p>
                                  <p>
                                    Not: {teklif.not || "-"}
                                  </p>
                                </div>

                                {teklif.eslesmeId ? (
                                  <Link
                                    href={`/chat/${teklif.eslesmeId}`}
                                    className="mt-3 inline-block rounded-xl bg-[#12345A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1b4777]"
                                  >
                                    Sohbete Git
                                  </Link>
                                ) : (
                                  <span className="mt-3 inline-block text-xs text-slate-500">
                                    Henüz eşleşme oluşturulmamış.
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="border-t border-slate-100 pt-3">
                        <button
                          onClick={() =>
                            silItem("yolculuk", yolculuk.id)
                          }
                          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                        >
                          Yolculuğu Sil
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
