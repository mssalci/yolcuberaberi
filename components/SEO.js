
import Head from "next/head";
import { useRouter } from "next/router";

export default function SEO({
  title,
  description,
  url,
  image,
  noIndex = false,
}) {
  const router = useRouter();
  const isEnglish = router.asPath.startsWith("/en");

  // Brand and platform SEO defaults
  const defaultTitle = isEnglish
    ? "Alonget | Passenger's Belongings – Shop Abroad, Earn While Traveling"
    : "Alonget | Yolcu Beraberi – Yurt Dışından Ürün Getirt, Kazan";

  const defaultDescription = isEnglish
    ? "Alonget's Passenger's Belongings connects people who want products from abroad with travelers who can bring them. Get the products you want or earn money by carrying items during your travels."
    : "Alonget Yolcu Beraberi, yurt dışından ürün getirmek isteyenlerle seyahat eden yolcuları buluşturur. İstediğin ürünleri getirmenin veya seyahat ederken kazanç sağlamanın kolay yolu.";

  // Platform domain
  const platformDomain = "https://www.yolcuberaberi.com.tr";

  // Corporate website
  const corporateDomain = "https://alonget.com";

  const defaultImage = `${platformDomain}/og-image.png`;

  const seoTitle = title || defaultTitle;
  const seoDescription = description || defaultDescription;

  const currentPath = router.asPath.split("?")[0].split("#")[0];

  const seoUrl = url || `${platformDomain}${currentPath}`;

  const seoImage = image || defaultImage;

  const locale = isEnglish ? "en_US" : "tr_TR";

  return (
    <Head>
      {/* Basic SEO */}
      <title>{seoTitle}</title>
      <meta name="description" content={seoDescription} />
      <meta
        name="robots"
        content={noIndex ? "noindex, nofollow" : "index, follow"}
      />

      <meta name="author" content="Alonget" />
      <meta name="application-name" content="Alonget" />

      {/* Canonical */}
      <link rel="canonical" href={seoUrl} />

      {/* Corporate brand */}
      <meta property="og:site_name" content="Alonget" />

      {/* Open Graph */}
      <meta property="og:type" content="website" />
      <meta property="og:title" content={seoTitle} />
      <meta property="og:description" content={seoDescription} />
      <meta property="og:url" content={seoUrl} />
      <meta property="og:image" content={seoImage} />
      <meta property="og:image:alt" content="Alonget - Yolcu Beraberi" />
      <meta property="og:locale" content={locale} />

      {/* Twitter / X */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={seoTitle} />
      <meta name="twitter:description" content={seoDescription} />
      <meta name="twitter:image" content={seoImage} />

      {/* Corporate website reference */}
      <meta
        name="publisher"
        content={corporateDomain}
      />
    </Head>
  );
}
