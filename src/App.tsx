/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion, AnimatePresence } from "motion/react";
import { 
  Music, 
  Calendar, 
  PlayCircle, 
  Award, 
  Share2, 
  Camera, 
  Film, 
  MapPin, 
  ArrowRight, 
  Mail, 
  Rss,
  Theater,
  Disc,
  BookOpen,
  User,
  Image as ImageIcon,
  Video,
  ExternalLink,
  Play,
  Menu,
  X,
  Facebook,
  Twitter,
  Instagram,
  Youtube,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { HashRouter, Routes, Route, Link, useLocation, useParams } from "react-router-dom";
import React, { useState, useEffect, createContext, useContext } from "react";
import Markdown from "react-markdown";
import DOMPurify from "dompurify";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import remarkSveltiaBlocks from "./services/remarkSveltiaBlocks";
import { fetchJson, fetchCollection } from "./services/dataService";

const markdownPlugins = [remarkGfm, remarkBreaks, remarkSveltiaBlocks];

// Text from Sveltia: HTML from the "wysiwyg" editor (sanitized), or older Markdown values.
const isHtml = (text: string) => /^\s*</.test(text) && /<\/?[a-z][\s\S]*>/i.test(text);
const sanitizeHtml = (html: string, inLink: boolean) => {
  const clean = DOMPurify.sanitize(html, { ADD_ATTR: ["target"] });
  // A link can't sit inside another link (clickable cards)
  return inLink ? clean.replace(/<a\b[^>]*>/gi, "<span>").replace(/<\/a>/gi, "</span>") : clean;
};

// External link buttons (Buy, Stream...). Inside a card that is itself a <Link>, a nested <a> is invalid,
// so the button opens the URL from a click handler instead. Without a URL the button is not shown.
const ExternalButton = ({ href, className, children, inCard = false }: { href?: string; className: string; children: React.ReactNode; inCard?: boolean }) => {
  const url = href?.trim();
  if (!url) return null;
  if (inCard) {
    const open = (e: React.SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); window.open(url, "_blank", "noopener,noreferrer"); };
    return <span role="link" tabIndex={0} className={`${className} cursor-pointer`} onClick={open} onKeyDown={(e) => { if (e.key === "Enter") open(e); }}>{children}</span>;
  }
  return <a href={url} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
};

const RichText = ({ text, className = "", inLink = false }: { text?: string | string[]; className?: string; inLink?: boolean }) => {
  const source = Array.isArray(text) ? text.join("\n\n") : text;
  if (!source) return null;
  if (isHtml(source)) {
    return <div className={`markdown-body ${className}`} dangerouslySetInnerHTML={{ __html: sanitizeHtml(source, inLink) }} />;
  }
  return (
    <div className={`markdown-body ${className}`}>
      <Markdown remarkPlugins={markdownPlugins} components={inLink ? { a: ({ children }) => <span>{children}</span> } : undefined}>
        {source}
      </Markdown>
    </div>
  );
};

// Initial placeholders to prevent crashes before fetch
const initialHome = {
  hero: { welcomeText: "", firstName: "", lastName: "", description: "", image: "", operaticRolesCount: "" },
  labels: {
    viewSchedule: "View Schedule",
    watchMedia: "Watch Media",
    upcomingPerformances: "Upcoming Performances",
    fullSchedule: "Full Schedule",
    bookTickets: "Book Tickets",
    latestNews: "Latest News"
  }
};
const initialProfile = { name: "", title: "", bio: "", image: "" };
const initialContact = { title: "", description: "", management: { name: "", location: "", email: "" } };
const initialFooter = { copyright: "", links: [] };
const defaultMenuItems = [
  { name: "Schedule", link: "/schedule" },
  { name: "News", link: "/news" },
  { name: "Profile", link: "/profile" },
  { name: "Gallery", link: "/gallery" },
  { name: "Media", link: "/media" },
  { name: "CD", link: "/cd" },
  { name: "Books", link: "/books" },
  { name: "Repertoire", link: "/repertoire" },
  { name: "Contact", link: "/contact" }
];
const initialMenu = { items: defaultMenuItems };
// Fixed page texts, editable in Sveltia ("Site Texts"); used as fallbacks for missing keys
const defaultSite = {
  global: { siteTitle: "Vitaly Yushmanov", siteName: "VITALY YUSHMANOV", siteSubtitle: "Baritone", emailLink: "", rssLink: "", shareLink: "" },
  social: [
    { name: "Facebook", url: "https://www.facebook.com/vitalyyushmanov/", icon: "facebook" },
    { name: "Twitter", url: "https://twitter.com/vitaly_jpn", icon: "twitter" },
    { name: "Instagram", url: "https://www.instagram.com/vitaly_y_japan/", icon: "instagram" },
    { name: "Youtube", url: "https://www.youtube.com/channel/UCuZ_sPJ9OzC4Z6xdVc9G02Q", icon: "youtube" }
  ],
  schedule: { title: "Performance Schedule", bookTickets: "Book Tickets" },
  performanceDetail: { back: "Back to Schedule", notFound: "Performance not found", detailsTitle: "Event Details", ticketsTitle: "Tickets", bookNow: "Book Now", aboutTitle: "About the Performance" },
  news: { title: "Latest News & Updates", readMore: "Read Full Story" },
  newsDetail: { back: "Back to News", notFound: "News not found", author: "Vitaly Yushmanov" },
  profile: { label: "Biography" },
  gallery: { title: "Gallery", back: "Back to Gallery", notFound: "Image not found" },
  media: {
    title: "Media & Recordings", videosTitle: "Featured Videos", audioTitle: "Audio Clips", audioFallback: "Audio Recording",
    back: "Back to Media", notFound: "Media not found", videoLabel: "Video", audioLabel: "Audio", durationLabel: "Duration",
    nowPlaying: "Now Playing", audioUnsupported: "Your browser does not support the audio element."
  },
  cd: {
    title: "Discography", featuredLabel: "Latest Release", buy: "Buy CD", stream: "Stream", back: "Back to Discography",
    notFound: "Album not found", releaseSuffix: "Release", buyDetail: "Buy Physical CD", streamDetail: "Stream Now",
    aboutTitle: "About the Album", tracklistTitle: "Tracklist"
  },
  books: {
    title: "Books", featuredLabel: "Featured Book", buy: "Buy Book", details: "Details", back: "Back to Books",
    notFound: "Book not found", buyDetail: "Buy Book", moreDetails: "More Details", aboutTitle: "About the Book", contentsTitle: "Contents"
  },
  repertoire: {
    title: "Repertoire", operaTitle: "Operatic Roles", concertTitle: "Concert & Oratorio", back: "Back to Repertoire",
    notFound: "Repertoire item not found", fromLabel: "from", aboutTitle: "About the Role",
    firstPerformanceTitle: "First Performance", notableProductionTitle: "Notable Production"
  },
  contact: {
    label: "Get in Touch", managementTitle: "General Management", nameLabel: "Name", namePlaceholder: "Your Name",
    emailLabel: "Email", emailPlaceholder: "your@email.com", subjectLabel: "Subject", subjectPlaceholder: "Performance Inquiry",
    messageLabel: "Message", messagePlaceholder: "Your message here...", submit: "Send Message",
    recipientLabel: "Recipient", recipientPlaceholder: "Select a recipient", phoneLabel: "Phone", phonePlaceholder: "+81 ...",
    websiteLabel: "Website", websitePlaceholder: "https://...",
    sendingLabel: "Sending...", successMessage: "Thank you! Your message has been sent.",
    errorMessage: "Sorry, the message could not be sent. Please try again later."
  }
};
const mergeSite = (data: any): typeof defaultSite => Object.fromEntries(
  Object.entries(defaultSite).map(([key, value]) => [
    key,
    Array.isArray(value) ? (Array.isArray(data?.[key]) ? data[key] : value) : { ...value, ...(data?.[key] || {}) }
  ])
) as typeof defaultSite;
const socialIcons: Record<string, typeof Facebook> = { facebook: Facebook, twitter: Twitter, instagram: Instagram, youtube: Youtube };

const DataContext = createContext<any>(null);

const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    // Fallback for components rendered outside the provider (shouldn't happen with current structure)
    return {
      homeData: initialHome,
      profileData: initialProfile,
      contactData: initialContact,
      footerData: initialFooter,
      menuData: initialMenu,
      site: defaultSite,
      news: [],
      performances: [],
      galleryItems: [],
      mediaItems: [],
      repertoireItems: [],
      cds: [],
      books: []
    };
  }
  return context;
};

const PageWrapper = ({ children }: { children: React.ReactNode }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -20 }}
    transition={{ duration: 0.5 }}
  >
    {children}
  </motion.div>
);

const Home = () => {
  const { homeData, performances, news, site } = useData();
  // Local YYYY-MM-DD; performances happening today still count as upcoming
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const futurePerformances = performances.filter((perf: any) => !perf.date || perf.date >= today);
  // Fall back to the 2 most recent past performances when nothing is scheduled
  const upcomingPerformances = futurePerformances.length > 0
    ? futurePerformances
    : performances.filter((perf: any) => perf.date).slice(-2);
  const socialLinks = site.social.map((link: { name: string; url: string; icon: string }) => ({
    name: link.name,
    href: link.url,
    Icon: socialIcons[link.icon] || ExternalLink
  }));

  return (
    <PageWrapper>
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-10">
      <div className="lg:col-span-7 flex flex-col gap-6 order-2 lg:order-1">
        <div className="flex flex-col gap-2">
          <span className="text-slate-400 font-bold tracking-[0.3em] uppercase text-sm">{homeData.hero.welcomeText}</span>
          <h1 className="hero-name-color text-6xl md:text-8xl font-black leading-none tracking-tighter">
            {homeData.hero.firstName} <br/> 
            <span className="hero-name-gradient">{homeData.hero.lastName}</span>
          </h1>
        </div>
        <RichText className="text-lg text-slate-400 max-w-xl leading-relaxed markdown-compact" text={homeData.hero.description} />
        
        <div className="flex flex-wrap gap-4 mt-4">
          <Link to="/schedule" className="flex items-center gap-2 px-8 py-4 rounded-xl bg-primary text-white font-bold text-lg shadow-xl shadow-primary/40 hover:-translate-y-1 transition-all group">
            {homeData.labels?.viewSchedule || "View Schedule"}
            <Calendar className="size-5 group-hover:scale-110 transition-transform" />
          </Link>
          <Link to="/media" className="flex items-center gap-2 px-8 py-4 rounded-xl glass text-slate-100 font-bold text-lg hover:bg-white/10 transition-all group">
            {homeData.labels?.watchMedia || "Watch Media"}
            <PlayCircle className="size-5 group-hover:scale-110 transition-transform" />
          </Link>
        </div>

        <div className="flex flex-wrap gap-5 mt-6">
          {socialLinks.map(({ name, href, Icon }) => (
            <div key={name} className="flex flex-col items-center gap-2 min-w-[74px]">
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={name}
                className="size-12 rounded-full glass flex items-center justify-center hover:text-primary hover:bg-white/5 transition-all"
              >
                <Icon className="size-5" />
              </a>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-slate-300 primary-text-color-hover transition-colors"
              >
                {name}
              </a>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5 order-1 lg:order-2">
        <div className="relative">
          <div className="absolute inset-0 bg-primary/30 blur-3xl rounded-full scale-75"></div>
          <div className="relative aspect-[4/5] rounded-3xl overflow-hidden border border-white/10 shadow-2xl glass p-3">
            <div className="w-full h-full rounded-2xl bg-cover bg-center" style={{ backgroundImage: `url('${homeData.hero.image}')` }}></div>
          </div>
        </div>
      </div>
    </section>

    <section className="mt-20">
      <div className="flex items-center justify-between mb-8 px-2">
        <h2 className="text-3xl font-bold tracking-tight">{homeData.labels?.upcomingPerformances || "Upcoming Performances"}</h2>
        <Link to="/schedule" className="primary-text-color font-bold text-sm uppercase tracking-widest flex items-center gap-2 group">
          {homeData.labels?.fullSchedule || "Full Schedule"} <ArrowRight className="size-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
      <div className="flex flex-col gap-4">
        {upcomingPerformances.slice(0, 2).map((perf, idx) => (
          <Link key={idx} to={`/schedule/${perf.id}`}>
            <motion.div 
              whileHover={{ x: 10 }}
              className="flex items-center gap-6 p-6 glass-card rounded-2xl border border-white/5 hover:bg-white/5 transition-all group"
            >
              <div className={`flex flex-col items-center justify-center p-3 rounded-xl min-w-[70px] ${perf.active ? 'bg-primary text-white' : 'glass text-white border border-white/10'}`}>
                <span className="text-[10px] font-bold uppercase tracking-wider">{perf.month}</span>
                <span className="text-2xl font-black">{perf.day}</span>
              </div>
              <div className="flex-1">
                <h4 className="text-lg font-bold group-hover:primary-text-color transition-colors">{perf.title}</h4>
                <p className="text-slate-400 text-sm flex items-center gap-2">
                  <MapPin className="size-3 text-primary" />
                  {perf.location}
                </p>
              </div>
              <div className="hidden md:flex gap-4">
                <button className="px-6 py-2 rounded-xl border border-primary text-primary font-bold hover:bg-primary hover:text-white transition-all text-sm">
                  {homeData.labels?.bookTickets || "Book Tickets"}
                </button>
                <div className="size-10 rounded-xl glass flex items-center justify-center text-primary hover:bg-primary hover:text-white transition-all">
                  <ArrowRight className="size-5" />
                </div>
              </div>
            </motion.div>
          </Link>
        ))}
      </div>
    </section>

    <section className="mt-20">
      <div className="flex items-center justify-between mb-8 px-2">
        <h2 className="text-3xl font-bold tracking-tight">{homeData.labels?.latestNews || "Latest News"}</h2>
          <Link to="/news" className="primary-text-color font-bold text-sm uppercase tracking-widest flex items-center gap-2 group">
          {homeData.labels?.viewAll || "View All"} <ArrowRight className="size-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {news.slice(0, 3).map((item, idx) => (
          <Link key={idx} to={`/news/${item.id}`}>
            <motion.div whileHover={{ y: -5 }} className="glass-card rounded-2xl overflow-hidden group cursor-pointer border border-white/5 hover:border-primary/50 transition-all h-full">
              <div className="p-6">
              <span className="text-[10px] font-bold primary-text-color uppercase tracking-[0.2em] mb-2 block">{item.category}</span>
              <h3 className="text-xl font-bold mb-2 group-hover:primary-text-color transition-colors">{item.title}</h3>
                <RichText inLink className="text-slate-400 text-sm line-clamp-2 markdown-compact" text={item.description} />
              </div>
            </motion.div>
          </Link>
        ))}
      </div>
    </section>
  </PageWrapper>
  );
};

const Schedule = () => {
  const { performances, site } = useData();
  return (
    <PageWrapper>
      <div className="py-10">
      <h2 className="text-4xl font-black mb-10 tracking-tight">{site.schedule.title}</h2>
      <div className="flex flex-col gap-6">
        {performances.map((perf, idx) => (
          <Link key={idx} to={`/schedule/${perf.id}`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between p-8 glass-card rounded-[2rem] border border-white/5 hover:bg-white/5 transition-all group">
              <div className="flex items-center gap-8">
                <div className={`flex flex-col items-center justify-center p-4 rounded-2xl min-w-[90px] ${perf.active ? 'bg-primary text-white' : 'glass-card text-white border border-white/20'}`}>
                  <span className="text-sm font-bold uppercase">{perf.month}</span>
                  <span className="text-3xl font-black">{perf.day}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <h4 className="text-2xl font-bold group-hover:primary-text-color transition-colors">{perf.title}</h4>
                  <p className="text-slate-400 flex items-center gap-2">
                    <MapPin className="size-4 text-primary" />
                    {perf.location}
                  </p>
                  {perf.subtitle && <span className="text-xs primary-text-color font-bold uppercase tracking-widest mt-2">{perf.subtitle}</span>}
                </div>
              </div>
              <div className="mt-6 md:mt-0 flex gap-4">
                <button className="px-8 py-3 rounded-xl border border-primary primary-text-color font-bold hover:bg-primary hover:text-white transition-all">
                  {site.schedule.bookTickets}
                </button>
                <div className="px-4 py-3 rounded-xl glass hover:bg-white/10 transition-all">
                  <Share2 className="size-5" />
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  </PageWrapper>
  );
};

// "2026-06-01" -> "Jun 1, 2026"; parsed as a local date to avoid timezone shifts
const formatNewsDate = (date?: string) => {
  const [year, month, day] = String(date || "").split("-").map(Number);
  if (!year || !month || !day) return "";
  return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

const News = () => {
  const { news, site } = useData();
  return (
    <PageWrapper>
      <div className="py-10">
      <h2 className="text-4xl font-black mb-10 tracking-tight">{site.news.title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {news.map((item, idx) => (
          <Link key={idx} to={`/news/${item.id}`}>
            <div className="glass-card rounded-[2rem] overflow-hidden group cursor-pointer border border-white/5 hover:border-primary/50 transition-all h-full">
              <div className="p-8">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold primary-text-color uppercase tracking-[0.2em]">{item.category}</span>
                  <span className="text-xs text-slate-500">{formatNewsDate(item.date)}</span>
                </div>
                <h3 className="text-2xl font-bold mb-4 leading-tight group-hover:primary-text-color transition-colors">{item.title}</h3>
                <RichText inLink className="text-slate-400 leading-relaxed mb-6 markdown-compact" text={item.description} />
                <div className="flex items-center gap-2 primary-text-color font-bold uppercase text-xs tracking-widest group/btn">
                  {site.news.readMore} <ArrowRight className="size-4 group-hover/btn:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  </PageWrapper>
  );
};

const Profile = () => {
  const { profileData, site } = useData();
  return (
    <PageWrapper>
      <div className="py-10 grid grid-cols-1 lg:grid-cols-2 gap-16 items-start">
      <div className="flex flex-col gap-8">
        <div>
          <span className="primary-text-color font-bold tracking-[0.3em] uppercase text-sm mb-2 block">{site.profile.label}</span>
          <h2 className="text-5xl font-black tracking-tight mb-3">{profileData.name}</h2>
          {profileData.title && (
            <p className="text-2xl primary-text-color font-semibold mb-6">{profileData.title}</p>
          )}
          <RichText className="text-lg text-slate-300 leading-relaxed" text={Array.isArray(profileData.bio) ? profileData.bio.join("\n\n") : profileData.bio} />
        </div>
      </div>
      <div className="relative">
        <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full scale-90"></div>
        <div className="relative rounded-[3rem] overflow-hidden border border-white/10 glass p-4">
          <img 
            src={profileData.image} 
            alt={`${profileData.name} Profile`} 
            className="w-full rounded-[2rem] grayscale hover:grayscale-0 transition-all duration-700"
          />
        </div>
      </div>
    </div>
  </PageWrapper>
  );
};

const Gallery = () => {
  const { galleryItems, site } = useData();
  return (
    <PageWrapper>
      <div className="py-10">
      <h2 className="text-4xl font-black mb-10 tracking-tight">{site.gallery.title}</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {galleryItems.map((item) => (
          <Link key={item.id} to={`/gallery/${item.id}`}>
            <div className="aspect-square glass-card rounded-2xl overflow-hidden group cursor-pointer relative">
              <img 
                src={item.image} 
                alt={item.title}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-primary/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Camera className="text-white size-8" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  </PageWrapper>
  );
};

// ---- Blocks of the custom pages built in the admin ("Pages (custom)" in public/admin/config.yml) ----
// Tailwind needs complete class names, so every option maps to a fixed class string.
const IMAGE_SIZE: Record<string, string> = { full: "w-full", large: "w-full max-w-3xl", medium: "w-full max-w-xl", small: "w-full max-w-sm" };
const BLOCK_ALIGN: Record<string, string> = { left: "mr-auto", center: "mx-auto", right: "ml-auto" };
const BUTTON_ALIGN: Record<string, string> = { left: "justify-start", center: "justify-center", right: "justify-end" };
const GALLERY_COLS: Record<string, string> = { "2": "sm:grid-cols-2", "3": "sm:grid-cols-2 md:grid-cols-3", "4": "sm:grid-cols-2 md:grid-cols-4" };
const COLUMN_RATIO: Record<string, string> = {
  "50-50": "md:grid-cols-2", "40-60": "md:grid-cols-[2fr_3fr]", "60-40": "md:grid-cols-[3fr_2fr]",
  "33-67": "md:grid-cols-[1fr_2fr]", "67-33": "md:grid-cols-[2fr_1fr]"
};
const SPACE_SIZE: Record<string, string> = { small: "h-2", medium: "h-10", large: "h-24" };
const LINE_SPACE: Record<string, string> = { small: "my-0", medium: "my-4", large: "my-12" };

// Site pages ("/contact") go through the router, other links open in a new tab (mailto:/tel: stay as they are)
const SmartLink = ({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) => {
  const url = href.trim().replace(/^#(?=\/)/, "");
  if (url.startsWith("/") && !url.startsWith("//")) return <Link to={url} className={className}>{children}</Link>;
  const external = /^(https?:)?\/\//i.test(url);
  return <a href={url} className={className} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{children}</a>;
};

const PageBlock = ({ block }: { block: any }) => {
  switch (block?.type) {
    case "text":
      return <RichText className="text-slate-300 leading-relaxed" text={block.body} />;
    case "image": {
      if (!block.image) return null;
      const img = <img src={block.image} alt={block.caption || ""} className={`w-full h-auto ${block.rounded === false ? "" : "rounded-2xl"}`} />;
      return (
        <figure className={`${IMAGE_SIZE[block.size] || IMAGE_SIZE.full} ${BLOCK_ALIGN[block.align] || BLOCK_ALIGN.center}`}>
          {block.link ? <SmartLink href={block.link} className="block hover:opacity-90 transition-opacity">{img}</SmartLink> : img}
          {block.caption && <figcaption className="mt-3 text-sm text-slate-400 text-center">{block.caption}</figcaption>}
        </figure>
      );
    }
    case "gallery": {
      const images = (block.images || []).filter((item: any) => item?.image);
      if (!images.length) return null;
      return (
        <div className={`grid grid-cols-1 gap-4 ${GALLERY_COLS[block.columns] || GALLERY_COLS["3"]}`}>
          {images.map((item: any, index: number) => (
            <figure key={index}>
              <a href={item.image} target="_blank" rel="noopener noreferrer" className="block aspect-[4/3] overflow-hidden rounded-2xl group">
                <img src={item.image} alt={item.caption || ""} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
              </a>
              {item.caption && <figcaption className="mt-2 text-sm text-slate-400 text-center">{item.caption}</figcaption>}
            </figure>
          ))}
        </div>
      );
    }
    case "video":
      if (!block.videoUrl) return null;
      return (
        <figure>
          <div className="aspect-video overflow-hidden rounded-2xl bg-slate-900">
            <iframe
              src={videoEmbedUrl(block.videoUrl)}
              title={block.caption || "Video"}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            ></iframe>
          </div>
          {block.caption && <figcaption className="mt-3 text-sm text-slate-400 text-center">{block.caption}</figcaption>}
        </figure>
      );
    case "audio":
      if (!block.audioUrl) return null;
      return (
        <div className="p-6 glass rounded-2xl border border-white/5">
          {block.title && <p className="mb-4 font-bold">{block.title}</p>}
          <audio controls src={block.audioUrl} className="w-full accent-primary"></audio>
        </div>
      );
    case "button":
      if (!block.label || !block.url) return null;
      return (
        <div className={`flex ${BUTTON_ALIGN[block.align] || BUTTON_ALIGN.left}`}>
          <SmartLink
            href={block.url}
            className={block.style === "outline"
              ? "inline-flex items-center gap-2 px-8 py-3 rounded-xl border border-white/30 bg-white/5 text-white font-bold hover:bg-white/15 transition-all"
              : "inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-primary text-white font-bold shadow-xl shadow-primary/30 hover:-translate-y-0.5 transition-all"}
          >
            {block.label}
          </SmartLink>
        </div>
      );
    case "divider":
      return block.style === "space"
        ? <div className={SPACE_SIZE[block.size] || SPACE_SIZE.medium} aria-hidden="true" />
        : <hr className={`border-0 border-t border-white/20 ${LINE_SPACE[block.size] || LINE_SPACE.medium}`} />;
    case "columns": {
      const reverse = block.reverseMobile;
      return (
        <div className={`grid grid-cols-1 gap-8 md:gap-12 ${COLUMN_RATIO[block.ratio] || COLUMN_RATIO["50-50"]} ${block.valign === "center" ? "items-center" : "items-start"}`}>
          <div className={`min-w-0 ${reverse ? "order-2 md:order-1" : ""}`}><PageBlocks blocks={block.left} /></div>
          <div className={`min-w-0 ${reverse ? "order-1 md:order-2" : ""}`}><PageBlocks blocks={block.right} /></div>
        </div>
      );
    }
    default:
      return null;
  }
};

const PageBlocks = ({ blocks }: { blocks?: any[] }) => {
  if (!Array.isArray(blocks) || !blocks.length) return null;
  return <div className="flex flex-col gap-8">{blocks.map((block, index) => <PageBlock key={index} block={block} />)}</div>;
};

const PAGE_WIDTH: Record<string, string> = { narrow: "max-w-3xl", normal: "max-w-5xl", wide: "max-w-7xl" };

const CustomPage = () => {
  const { id } = useParams();
  const { pages } = useData();
  const page = pages.find((p: any) => p.id === id);

  if (!page) return <div className="py-20 text-center">Page not found</div>;

  return (
    <PageWrapper>
      <div className={`py-10 mx-auto ${PAGE_WIDTH[page.width] || PAGE_WIDTH.normal}`}>
        {page.showTitle !== false && page.title && <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-4">{page.title}</h1>}
        {page.subtitle && <p className="text-xl text-slate-400 mb-10">{page.subtitle}</p>}
        {page.showTitle !== false && page.title && !page.subtitle && <div className="mb-10" />}
        <PageBlocks blocks={page.blocks} />
      </div>
    </PageWrapper>
  );
};

// Accepts ordinary YouTube links (watch, youtu.be, shorts, live) as well as embed URLs
const youtubeId = (url?: string) =>
  String(url || "").match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|shorts\/|live\/|watch\?(?:.*&)?v=))([\w-]{11})/)?.[1] || "";
const videoEmbedUrl = (url?: string) => {
  const id = youtubeId(url);
  return id ? `https://www.youtube.com/embed/${id}` : url || "";
};
// Uploaded thumbnail first, then the YouTube preview image
const videoThumbnail = (item: { image?: string; videoUrl?: string }) => {
  const id = youtubeId(item.videoUrl);
  return item.image || (id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : "");
};

const Media = () => {
  const { mediaItems, site } = useData();
  return (
    <PageWrapper>
      <div className="py-10">
      <h2 className="text-4xl font-black mb-10 tracking-tight">{site.media.title}</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div className="flex flex-col gap-6">
          <h3 className="text-2xl font-bold flex items-center gap-3">
            <Video className="text-primary" /> {site.media.videosTitle}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-6">
            {mediaItems.filter(m => m.type === "video").map(video => (
              <Link key={video.id} to={`/media/${video.id}`}>
              <div className="aspect-video glass rounded-[2rem] overflow-hidden relative group cursor-pointer border border-white/10">
                <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('${videoThumbnail(video)}')` }}></div>
                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 group-hover:backdrop-blur-[2px] transition-all flex items-center justify-center">
                  <div className="size-20 rounded-full bg-primary/90 text-white flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform border border-white/20">
                    <PlayCircle className="size-10" />
                  </div>
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-8 bg-gradient-to-t from-black/80 to-transparent">
                <h4 className="text-xl font-bold group-hover:primary-text-color transition-colors">{video.title}</h4>
                  <p className="text-sm text-slate-300">{video.subtitle}</p>
                </div>
              </div>
            </Link>
          ))}
          </div>
        </div>
        <div className="flex flex-col gap-6">
          <h3 className="text-2xl font-bold flex items-center gap-3">
            <Music className="text-primary" /> {site.media.audioTitle}
          </h3>
          <div className="flex flex-col gap-4">
            {mediaItems.filter(m => m.type === "audio").map((track) => (
              <Link key={track.id} to={`/media/${track.id}`}>
                <div className="glass p-6 rounded-2xl flex items-center justify-between group hover:bg-white/10 hover:border-primary/30 transition-all border border-white/5 relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="flex items-center gap-5 relative z-10">
                    <div className="size-12 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary group-hover:scale-110 transition-all shadow-lg shadow-primary/0 group-hover:shadow-primary/20">
                      <PlayCircle className="size-6 text-primary group-hover:text-white" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-bold text-lg group-hover:primary-text-color transition-colors">{track.title}</span>
                      <span className="text-xs text-slate-500 uppercase tracking-widest">{track.subtitle || site.media.audioFallback}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 relative z-10">
                    <span className="text-sm text-slate-400 font-mono bg-white/5 px-3 py-1 rounded-full">{track.duration}</span>
                    <ArrowRight className="size-4 text-primary opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  </PageWrapper>
  );
};

const CD = () => {
  const { cds, site } = useData();
  return (
    <PageWrapper>
      <div className="py-10">
      <h2 className="text-4xl font-black mb-10 tracking-tight">{site.cd.title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
        {cds.filter(cd => cd.featured).map(cd => (
          <Link key={cd.id} to={`/cd/${cd.id}`} className="block">
            <div className="glass-card p-10 rounded-[3rem] border border-white/10 flex flex-col md:flex-row gap-10 items-center hover:bg-white/5 transition-all group">
              <div className="w-64 aspect-square rounded-2xl overflow-hidden shadow-2xl relative">
                <img 
                  src={cd.image} 
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  alt={cd.title}
                />
                <div className="absolute inset-0 bg-primary/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Disc className="text-white size-12 animate-spin-slow" />
                </div>
              </div>
              <div className="flex flex-col gap-4 flex-1 text-center md:text-left">
                <span className="primary-text-color font-bold uppercase tracking-widest text-xs">{site.cd.featuredLabel}</span>
                <h3 className="text-3xl font-black group-hover:primary-text-color transition-colors">{cd.title}</h3>
                <RichText inLink className="text-slate-400 markdown-compact" text={cd.description} />
                <div className="flex flex-wrap justify-center md:justify-start gap-3 mt-4">
                  <ExternalButton inCard href={cd.buyLink} className="px-6 py-2 rounded-lg bg-primary text-white text-xs font-bold uppercase tracking-widest flex items-center gap-2 hover:brightness-125 transition-all">
                    {site.cd.buy} <ExternalLink className="size-3" />
                  </ExternalButton>
                  <ExternalButton inCard href={cd.streamLink} className="px-6 py-2 rounded-lg glass text-xs font-bold uppercase tracking-widest hover:bg-white/10 transition-all">
                    {site.cd.stream}
                  </ExternalButton>
                </div>
              </div>
            </div>
          </Link>
        ))}
        <div className="grid grid-cols-1 gap-6">
          {cds.filter(cd => !cd.featured).map((album) => (
            <Link key={album.id} to={`/cd/${album.id}`}>
              <div className="glass p-6 rounded-2xl flex items-center gap-6 border border-white/5 hover:bg-white/5 transition-all group">
                <div className="size-20 rounded-xl bg-slate-800 flex items-center justify-center overflow-hidden">
                  <img src={album.image} className="w-full h-full object-cover opacity-50 group-hover:opacity-100 transition-opacity" alt={album.title} />
                </div>
                <div className="flex flex-col">
                  <h4 className="text-xl font-bold group-hover:primary-text-color transition-colors">{album.title}</h4>
                  <span className="text-sm text-slate-500">{album.year}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  </PageWrapper>
  );
};

const Books = () => {
  const { books, site } = useData();
  return (
    <PageWrapper>
      <div className="py-10">
      <h2 className="text-4xl font-black mb-10 tracking-tight">{site.books.title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
        {books.filter(book => book.featured).map(book => (
          <Link key={book.id} to={`/books/${book.id}`} className="block">
            <div className="glass-card p-10 rounded-[3rem] border border-white/10 flex flex-col md:flex-row gap-10 items-center hover:bg-white/5 transition-all group">
              <div className="w-64 aspect-[3/4] rounded-2xl overflow-hidden shadow-2xl relative">
                <img
                  src={book.image}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  alt={book.title}
                />
                <div className="absolute inset-0 bg-primary/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <BookOpen className="text-white size-12" />
                </div>
              </div>
              <div className="flex flex-col gap-4 flex-1 text-center md:text-left">
                <span className="primary-text-color font-bold uppercase tracking-widest text-xs">{site.books.featuredLabel}</span>
                <h3 className="text-3xl font-black group-hover:primary-text-color transition-colors">{book.title}</h3>
                <RichText inLink className="text-slate-400 markdown-compact" text={book.description} />
                <div className="flex flex-wrap justify-center md:justify-start gap-3 mt-4">
                  <ExternalButton inCard href={book.buyLink} className="px-6 py-2 rounded-lg bg-primary text-white text-xs font-bold uppercase tracking-widest flex items-center gap-2 hover:brightness-125 transition-all">
                    {site.books.buy} <ExternalLink className="size-3" />
                  </ExternalButton>
                  <div className="px-6 py-2 rounded-lg glass text-xs font-bold uppercase tracking-widest">
                    {site.books.details}
                  </div>
                </div>
              </div>
            </div>
          </Link>
        ))}
        <div className="grid grid-cols-1 gap-6">
          {books.filter(book => !book.featured).map((book) => (
            <Link key={book.id} to={`/books/${book.id}`}>
              <div className="glass p-6 rounded-2xl flex items-center gap-6 border border-white/5 hover:bg-white/5 transition-all group">
                <div className="size-20 rounded-xl bg-slate-800 flex items-center justify-center overflow-hidden">
                  <img src={book.image} className="w-full h-full object-cover opacity-50 group-hover:opacity-100 transition-opacity" alt={book.title} />
                </div>
                <div className="flex flex-col">
                  <h4 className="text-xl font-bold group-hover:primary-text-color transition-colors">{book.title}</h4>
                  <span className="text-sm text-slate-500">{book.year}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  </PageWrapper>
  );
};

const Repertoire = () => {
  const { repertoireItems, site } = useData();
  return (
    <PageWrapper>
      <div className="py-10">
      <h2 className="text-4xl font-black mb-10 tracking-tight">{site.repertoire.title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
        <div className="flex flex-col gap-8">
          <h3 className="text-2xl font-bold primary-text-color flex items-center gap-3">
            <Theater className="size-6" /> {site.repertoire.operaTitle}
          </h3>
          <div className="flex flex-col gap-4">
            {repertoireItems.filter(i => i.type === "opera").map((item) => (
              <Link key={item.id} to={`/repertoire/${item.id}`}>
                <div className="glass p-5 rounded-2xl flex justify-between items-center border border-white/5 hover:bg-white/5 transition-all group">
                  <div>
                    <span className="text-xs text-slate-500 uppercase tracking-widest">{item.composer}</span>
                    <h4 className="text-xl font-bold group-hover:primary-text-color transition-colors">{item.role}</h4>
                  </div>
                  <span className="text-sm italic primary-text-color">{item.opera}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-8">
          <h3 className="text-2xl font-bold primary-text-color flex items-center gap-3">
            <Music className="size-6" /> {site.repertoire.concertTitle}
          </h3>
          <div className="flex flex-col gap-4">
            {repertoireItems.filter(i => i.type === "concert").map((item) => (
              <Link key={item.id} to={`/repertoire/${item.id}`}>
                <div className="glass p-5 rounded-2xl flex justify-between items-center border border-white/5 hover:bg-white/5 transition-all group">
                  <div>
                    <span className="text-xs text-slate-500 uppercase tracking-widest">{item.composer}</span>
                    <h4 className="text-xl font-bold group-hover:primary-text-color transition-colors">{item.work || item.role}</h4>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  </PageWrapper>
  );
};

// Cloudflare Turnstile (anti-bot check, runs in the background). The site key is set in the admin
// (Contact > Turnstile Site Key); without it the form works as before.
const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let turnstileLoading: Promise<any> | null = null;
const loadTurnstile = () => {
  const w = window as any;
  if (w.turnstile) return Promise.resolve(w.turnstile);
  turnstileLoading ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SRC;
    script.async = true;
    script.onload = () => resolve(w.turnstile);
    script.onerror = () => { turnstileLoading = null; reject(new Error("Turnstile failed to load")); };
    document.head.appendChild(script);
  });
  return turnstileLoading;
};

const useTurnstile = (siteKey: string) => {
  const boxRef = React.useRef<HTMLDivElement>(null);
  const widgetIdRef = React.useRef<string | null>(null);
  const tokenRef = React.useRef("");
  const waitersRef = React.useRef<((token: string) => void)[]>([]);

  const setToken = (token: string) => {
    tokenRef.current = token;
    if (token) waitersRef.current.splice(0).forEach(resolve => resolve(token));
  };

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;
    loadTurnstile()
      .then(turnstile => {
        if (cancelled || !boxRef.current) return;
        widgetIdRef.current = turnstile.render(boxRef.current, {
          sitekey: siteKey,
          action: "contact",
          // Shown only if Cloudflare really needs the visitor to click (never in "Invisible" widget mode)
          appearance: "interaction-only",
          "refresh-expired": "auto",
          callback: (token: string) => setToken(token),
          "expired-callback": () => setToken(""),
          "error-callback": () => { setToken(""); return true; }
        });
      })
      .catch(error => console.error(error));
    return () => {
      cancelled = true;
      if (widgetIdRef.current) (window as any).turnstile?.remove(widgetIdRef.current);
      widgetIdRef.current = null;
      tokenRef.current = "";
    };
  }, [siteKey]);

  // Token for one submission: waits a few seconds if the background check has not finished yet
  const getToken = (timeoutMs = 8000) => {
    if (!siteKey) return Promise.resolve("");
    if (tokenRef.current) return Promise.resolve(tokenRef.current);
    return new Promise<string>(resolve => {
      const done = (token: string) => { clearTimeout(timer); resolve(token); };
      const timer = setTimeout(() => {
        waitersRef.current = waitersRef.current.filter(w => w !== done);
        resolve("");
      }, timeoutMs);
      waitersRef.current.push(done);
    });
  };

  // A token is valid for one submission only
  const reset = () => {
    tokenRef.current = "";
    if (widgetIdRef.current) (window as any).turnstile?.reset(widgetIdRef.current);
  };

  return { boxRef, getToken, reset };
};

const Contact = () => {
  const { contactData, site } = useData();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
    recipient: "",
    phone: "",
    website: ""
  });
  // Recipients come from the admin (Contact > Recipients). The select only holds the list position,
  // the recipient ID is looked up when the form is sent.
  const recipients = (contactData.recipients || []).filter((r: any) => r?.name && r?.id);

  const emptyForm = { name: "", email: "", subject: "", message: "", recipient: "", phone: "", website: "" };
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    if (status === "success" || status === "error") setStatus("idle");
    setFormData((current) => ({
      ...current,
      [name]: value
    }));
  };

  // Spam protection: a hidden "honeypot" field that people never see but bots fill in,
  // plus a minimum time between opening the page and sending (bots submit instantly).
  const honeypotRef = React.useRef<HTMLInputElement>(null);
  const openedAtRef = React.useRef(Date.now());
  const turnstile = useTurnstile(String(contactData.turnstileSiteKey || "").trim());

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (status === "sending") return;
    setStatus("sending");

    const honeypot = honeypotRef.current?.value || "";
    if (honeypot) {
      // Bot: looks like success, nothing is sent
      setStatus("success");
      return;
    }
    // Sent faster than a person could fill the form: wait out the rest of the minimum time
    const waitMs = 3000 - (Date.now() - openedAtRef.current);
    if (waitMs > 0) await new Promise(resolve => setTimeout(resolve, waitMs));
    const elapsedMs = Date.now() - openedAtRef.current;

    const turnstileToken = await turnstile.getToken();
    const recipient = recipients[Number(formData.recipient)];
    const payload = {
      recipientId: recipient?.id || "",
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      website: formData.website,
      subject: formData.subject,
      message: formData.message,
      // Also checked by the Cloudflare function, for bots that post to the API directly
      hp: honeypot,
      elapsedMs,
      // Cloudflare Turnstile token, verified by the Cloudflare function (empty when no site key is set)
      turnstileToken
    };

    try {
      const response = await fetch("https://24x365days.com/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${await response.text().catch(() => "")}`);
      setStatus("success");
      setFormData(emptyForm);
    } catch (error) {
      console.error("Failed to send contact form", error);
      setStatus("error");
    } finally {
      turnstile.reset();
    }
  };

  return (
    <PageWrapper>
      <div className="py-10 grid grid-cols-1 lg:grid-cols-2 gap-16">
      <div className="flex flex-col gap-8">
        <div>
          <span className="primary-text-color font-bold tracking-[0.3em] uppercase text-sm mb-2 block">{site.contact.label}</span>
          <h2 className="text-5xl font-black tracking-tight mb-6">{contactData.title}</h2>
          <RichText className="text-lg text-slate-400 leading-relaxed markdown-compact" text={contactData.description} />
        </div>

        <div className="flex flex-col gap-6">
          <div className="glass p-8 rounded-3xl border border-white/10">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Award className="text-primary size-5" /> {site.contact.managementTitle}
            </h3>
            <div className="flex flex-col gap-2 text-slate-300">
              <p className="font-bold text-white">{contactData.management.name}</p>
              <p>{contactData.management.location}</p>
              <a href={`mailto:${contactData.management.email}`} className="primary-text-color hover:underline">{contactData.management.email}</a>
            </div>
          </div>

          <div className="flex gap-4">
            {site.global.emailLink && (
              <a href={site.global.emailLink} className="size-14 rounded-2xl glass flex items-center justify-center hover:bg-primary/20 transition-all text-slate-400 hover:text-primary">
                <Mail className="size-6" />
              </a>
            )}
            {site.global.shareLink && (
              <a href={site.global.shareLink} target="_blank" rel="noopener noreferrer" className="size-14 rounded-2xl glass flex items-center justify-center hover:bg-primary/20 transition-all text-slate-400 hover:text-primary">
                <Share2 className="size-6" />
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="glass-card p-10 rounded-[3rem] border border-white/10 shadow-2xl">
        <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
          {/* Honeypot: off-screen (not display:none, which many bots skip), out of the tab order and hidden from screen readers.
              The name is deliberately not "address"/"phone", so browser autofill does not fill it for real visitors. */}
          <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", top: "auto", width: 1, height: 1, overflow: "hidden" }}>
            <label htmlFor="contact-hp">Leave this field empty</label>
            <input ref={honeypotRef} id="contact-hp" type="text" name="hp_note" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>
          {recipients.length > 0 && (
            <div className="flex flex-col gap-2">
              <label htmlFor="contact-recipient" className="text-xs uppercase tracking-widest font-bold text-slate-500 ml-1">{site.contact.recipientLabel} *</label>
              <select
                id="contact-recipient"
                name="recipient"
                required
                value={formData.recipient}
                onChange={handleInputChange}
                className={`bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition-all ${formData.recipient === "" ? "text-slate-500" : ""}`}
              >
                <option value="" disabled className="bg-[#0A141F]">{site.contact.recipientPlaceholder}</option>
                {recipients.map((r: any, index: number) => (
                  <option key={index} value={String(index)} className="bg-[#0A141F] text-white">{r.name}</option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex flex-col gap-2">
              <label className="text-xs uppercase tracking-widest font-bold text-slate-500 ml-1">{site.contact.nameLabel} *</label>
              <input
                type="text"
                name="name"
                required
                value={formData.name}
                onChange={handleInputChange}
                className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition-all"
                placeholder={site.contact.namePlaceholder}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-xs uppercase tracking-widest font-bold text-slate-500 ml-1">{site.contact.emailLabel} *</label>
              <input
                type="email"
                name="email"
                required
                value={formData.email}
                onChange={handleInputChange}
                className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition-all"
                placeholder={site.contact.emailPlaceholder}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex flex-col gap-2">
              <label className="text-xs uppercase tracking-widest font-bold text-slate-500 ml-1">{site.contact.phoneLabel}</label>
              <input
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleInputChange}
                className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition-all"
                placeholder={site.contact.phonePlaceholder}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-xs uppercase tracking-widest font-bold text-slate-500 ml-1">{site.contact.websiteLabel}</label>
              <input
                type="text"
                name="website"
                value={formData.website}
                onChange={handleInputChange}
                className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition-all"
                placeholder={site.contact.websitePlaceholder}
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs uppercase tracking-widest font-bold text-slate-500 ml-1">{site.contact.subjectLabel} *</label>
            <input
              type="text"
              name="subject"
              required
              value={formData.subject}
              onChange={handleInputChange}
              className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition-all"
              placeholder={site.contact.subjectPlaceholder}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-xs uppercase tracking-widest font-bold text-slate-500 ml-1">{site.contact.messageLabel} *</label>
            <textarea
              rows={5}
              name="message"
              required
              value={formData.message}
              onChange={handleInputChange}
              className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition-all resize-none"
              placeholder={site.contact.messagePlaceholder}
            ></textarea>
          </div>
          <div ref={turnstile.boxRef} className="empty:hidden flex justify-center" />
          <div role="status" aria-live="polite" className="empty:hidden">
            {status === "success" && (
              <p className="flex items-start gap-3 rounded-xl border border-green-400/40 bg-green-400/10 px-4 py-3 text-green-300">
                <CheckCircle2 className="size-5 shrink-0 mt-0.5" /> <span>{site.contact.successMessage}</span>
              </p>
            )}
            {status === "error" && (
              <p className="flex items-start gap-3 rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-red-300">
                <AlertCircle className="size-5 shrink-0 mt-0.5" /> <span>{site.contact.errorMessage}</span>
              </p>
            )}
          </div>
          <button
            disabled={status === "sending"}
            className="bg-primary text-white font-bold py-4 rounded-xl shadow-xl shadow-primary/30 hover:-translate-y-1 transition-all disabled:opacity-60 disabled:hover:translate-y-0 disabled:cursor-wait"
          >
            {status === "sending" ? site.contact.sendingLabel : site.contact.submit}
          </button>
        </form>
      </div>
    </div>
  </PageWrapper>
  );
};

const NewsDetail = () => {
  const { id } = useParams();
  const { news, site } = useData();
  const item = news.find((n: any) => n.id === id);

  if (!item) return <div className="py-20 text-center">{site.newsDetail.notFound}</div>;

  return (
    <PageWrapper>
      <div className="py-10 max-w-4xl mx-auto">
        <Link to="/news" className="flex items-center gap-2 primary-text-color font-bold uppercase text-xs tracking-widest mb-8 hover:-translate-x-1 transition-transform inline-flex">
          <ArrowRight className="size-4 rotate-180" /> {site.newsDetail.back}
        </Link>
        <div className="glass-card rounded-[3rem] overflow-hidden border border-white/10">
          <div className="p-10 md:p-16">
            <span className="primary-text-color font-bold uppercase tracking-[0.3em] text-sm mb-4 block">{item.category}</span>
            <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-8 leading-tight">{item.title}</h1>
            <div className="flex items-center gap-4 mb-10 pb-10 border-b border-white/5">
              <div className="size-12 rounded-full bg-primary/20 flex items-center justify-center">
                <User className="text-primary size-6" />
              </div>
              <div>
                <p className="font-bold">{site.newsDetail.author}</p>
                <p className="text-xs text-slate-500">{[formatNewsDate(item.date), item.readTime].filter(Boolean).join(" • ")}</p>
              </div>
            </div>
            <div className="text-lg text-slate-300 leading-relaxed space-y-6">
              <RichText className="text-xl text-white font-medium italic markdown-compact" text={item.description} />
              <RichText className="" text={item.body} />
            </div>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

const PerformanceDetail = () => {
  const { id } = useParams();
  const { performances, site } = useData();
  const perf = performances.find((p: any) => p.id === id);

  if (!perf) return <div className="py-20 text-center">{site.performanceDetail.notFound}</div>;
  const details = Array.isArray(perf.details) ? perf.details : [];
  const tickets = Array.isArray(perf.tickets) ? perf.tickets : [];
  const bookNowClass = "block text-center w-full py-4 bg-primary text-white font-bold rounded-xl shadow-xl shadow-primary/30 hover:-translate-y-1 transition-all mt-4";

  return (
    <PageWrapper>
      <div className="py-10 max-w-4xl mx-auto">
        <Link to="/schedule" className="flex items-center gap-2 primary-text-color font-bold uppercase text-xs tracking-widest mb-8 hover:-translate-x-1 transition-transform inline-flex">
          <ArrowRight className="size-4 rotate-180" /> {site.performanceDetail.back}
        </Link>
        <div className="glass-card rounded-[3rem] overflow-hidden border border-white/10 p-10 md:p-16">
          <div className="flex flex-col md:flex-row gap-10 items-start md:items-center mb-12">
            <div className={`flex flex-col items-center justify-center p-6 rounded-3xl min-w-[120px] ${perf.active ? 'bg-primary text-white' : 'glass-card text-white border border-white/20'}`}>
              <span className="text-lg font-bold uppercase">{perf.month}</span>
              <span className="text-5xl font-black">{perf.day}</span>
            </div>
            <div>
              <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-4">{perf.title}</h1>
              <p className="text-xl text-slate-400 flex items-center gap-3">
                <MapPin className="size-6 text-primary" />
                {perf.location}
              </p>
            </div>
          </div>
          
          {(details.length > 0 || tickets.length > 0 || perf.ticketUrl) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 mb-12">
            {details.length > 0 && (
            <div className="space-y-6">
              <h3 className="text-2xl font-bold border-b border-white/5 pb-4">{site.performanceDetail.detailsTitle}</h3>
              <div className="space-y-4">
                {details.map((detail: { label: string; value: string }, idx: number) => (
                  <div key={idx} className="flex justify-between">
                    <span className="text-slate-500">{detail.label}</span>
                    <span className="font-bold">{detail.value}</span>
                  </div>
                ))}
              </div>
            </div>
            )}
            {(tickets.length > 0 || perf.ticketUrl) && (
            <div className="space-y-6">
              <h3 className="text-2xl font-bold border-b border-white/5 pb-4">{site.performanceDetail.ticketsTitle}</h3>
              <div className="space-y-4">
                {tickets.map((ticket: { label: string; price: string }, idx: number) => (
                  <div key={idx} className="flex justify-between">
                    <span className="text-slate-500">{ticket.label}</span>
                    <span className="font-bold">{ticket.price}</span>
                  </div>
                ))}
                {perf.ticketUrl ? (
                  <a href={perf.ticketUrl} target="_blank" rel="noopener noreferrer" className={bookNowClass}>
                    {site.performanceDetail.bookNow}
                  </a>
                ) : (
                  <button className={bookNowClass}>
                    {site.performanceDetail.bookNow}
                  </button>
                )}
              </div>
            </div>
            )}
          </div>
          )}

          <div className="space-y-6">
            <h3 className="text-2xl font-bold border-b border-white/5 pb-4">{site.performanceDetail.aboutTitle}</h3>
            <RichText className="text-slate-300 leading-relaxed" text={perf.body} />
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

const CDDetail = () => {
  const { id } = useParams();
  const { cds, site } = useData();
  const cd = cds.find((c: any) => c.id === id);

  if (!cd) return <div className="py-20 text-center">{site.cd.notFound}</div>;

  return (
    <PageWrapper>
      <div className="py-10 max-w-4xl mx-auto">
        <Link to="/cd" className="flex items-center gap-2 primary-text-color font-bold uppercase text-xs tracking-widest mb-8 hover:-translate-x-1 transition-transform inline-flex">
          <ArrowRight className="size-4 rotate-180" /> {site.cd.back}
        </Link>
        <div className="glass-card rounded-[3rem] overflow-hidden border border-white/10 p-10 md:p-16">
          <div className="flex flex-col md:flex-row gap-12 items-center md:items-start mb-16">
            <div className="w-72 aspect-square rounded-3xl overflow-hidden shadow-2xl relative group">
              <img src={cd.image} className="w-full h-full object-cover" alt={cd.title} />
              <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                <Disc className="text-white/50 size-20 animate-spin-slow" />
              </div>
            </div>
            <div className="flex-1 text-center md:text-left">
              <span className="primary-text-color font-bold uppercase tracking-[0.3em] text-sm mb-4 block">{cd.year} {site.cd.releaseSuffix}</span>
              <h1 className="text-5xl md:text-7xl font-black tracking-tight mb-6 leading-tight">{cd.title}</h1>
              <RichText className="text-xl text-slate-400 mb-8 leading-relaxed markdown-compact" text={cd.description} />
              <div className="flex flex-wrap justify-center md:justify-start gap-4">
                <ExternalButton href={cd.buyLink} className="px-10 py-4 bg-primary text-white font-bold rounded-xl shadow-xl shadow-primary/30 hover:-translate-y-1 transition-all flex items-center gap-2">
                  {site.cd.buyDetail} <ExternalLink className="size-4" />
                </ExternalButton>
                <ExternalButton href={cd.streamLink} className="px-10 py-4 glass text-white font-bold rounded-xl hover:bg-white/10 transition-all">
                  {site.cd.streamDetail}
                </ExternalButton>
              </div>
            </div>
          </div>

          <div className="space-y-12">
            <section>
              <h3 className="text-3xl font-bold border-b border-white/5 pb-6 mb-6">{site.cd.aboutTitle}</h3>
              <RichText className="text-slate-300 leading-relaxed" text={cd.body} />
            </section>

            {cd.tracks && cd.tracks.length > 0 && (
              <section>
                <h3 className="text-3xl font-bold border-b border-white/5 pb-6 mb-8">{site.cd.tracklistTitle}</h3>
                <div className="space-y-4">
                  {cd.tracks.map((track: string, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-6 rounded-2xl hover:bg-white/5 transition-all group border border-transparent hover:border-white/5">
                      <div className="flex items-center gap-6">
                        <span className="text-slate-600 font-mono w-6 text-lg">{idx + 1}</span>
                        <span className="font-bold text-xl group-hover:primary-text-color transition-colors">{track}</span>
                      </div>
                      <div className="size-10 rounded-full glass flex items-center justify-center text-primary opacity-0 group-hover:opacity-100 transition-all">
                        <Play className="size-4 fill-current" />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

const BookDetail = () => {
  const { id } = useParams();
  const { books, site } = useData();
  const book = books.find((b: any) => b.id === id);

  if (!book) return <div className="py-20 text-center">{site.books.notFound}</div>;

  return (
    <PageWrapper>
      <div className="py-10 max-w-4xl mx-auto">
        <Link to="/books" className="flex items-center gap-2 primary-text-color font-bold uppercase text-xs tracking-widest mb-8 hover:-translate-x-1 transition-transform inline-flex">
          <ArrowRight className="size-4 rotate-180" /> {site.books.back}
        </Link>
        <div className="glass-card rounded-[3rem] overflow-hidden border border-white/10 p-10 md:p-16">
          <div className="flex flex-col md:flex-row gap-12 items-center md:items-start mb-16">
            <div className="w-72 aspect-[3/4] rounded-3xl overflow-hidden shadow-2xl relative group">
              <img src={book.image} className="w-full h-full object-cover" alt={book.title} />
              <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                <BookOpen className="text-white/50 size-20" />
              </div>
            </div>
            <div className="flex-1 text-center md:text-left">
              <span className="primary-text-color font-bold uppercase tracking-[0.3em] text-sm mb-4 block">{book.year}</span>
              <h1 className="text-5xl md:text-7xl font-black tracking-tight mb-6 leading-tight">{book.title}</h1>
              <RichText className="text-xl text-slate-400 mb-8 leading-relaxed markdown-compact" text={book.description} />
              <div className="flex flex-wrap justify-center md:justify-start gap-4">
                <ExternalButton href={book.buyLink} className="px-10 py-4 bg-primary text-white font-bold rounded-xl shadow-xl shadow-primary/30 hover:-translate-y-1 transition-all flex items-center gap-2">
                  {site.books.buyDetail} <ExternalLink className="size-4" />
                </ExternalButton>
                <ExternalButton href={book.detailsLink} className="px-10 py-4 glass text-white font-bold rounded-xl hover:bg-white/10 transition-all">
                  {site.books.moreDetails}
                </ExternalButton>
              </div>
            </div>
          </div>

          <div className="space-y-12">
            <section>
              <h3 className="text-3xl font-bold border-b border-white/5 pb-6 mb-6">{site.books.aboutTitle}</h3>
              <RichText className="text-slate-300 leading-relaxed" text={book.body} />
            </section>

            {book.contents && book.contents.length > 0 && (
              <section>
                <h3 className="text-3xl font-bold border-b border-white/5 pb-6 mb-8">{site.books.contentsTitle}</h3>
                <div className="space-y-4">
                  {book.contents.map((item: string, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-6 rounded-2xl hover:bg-white/5 transition-all group border border-transparent hover:border-white/5">
                      <div className="flex items-center gap-6">
                        <span className="text-slate-600 font-mono w-6 text-lg">{idx + 1}</span>
                        <span className="font-bold text-xl group-hover:primary-text-color transition-colors">{item}</span>
                      </div>
                      <div className="size-10 rounded-full glass flex items-center justify-center text-primary opacity-0 group-hover:opacity-100 transition-all">
                        <BookOpen className="size-4" />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

const GalleryDetail = () => {
  const { id } = useParams();
  const { galleryItems, site } = useData();
  const item = galleryItems.find((g: any) => g.id === id);

  if (!item) return <div className="py-20 text-center">{site.gallery.notFound}</div>;

  return (
    <PageWrapper>
      <div className="py-10 max-w-5xl mx-auto">
        <Link to="/gallery" className="flex items-center gap-2 primary-text-color font-bold uppercase text-xs tracking-widest mb-8 hover:-translate-x-1 transition-transform inline-flex">
          <ArrowRight className="size-4 rotate-180" /> {site.gallery.back}
        </Link>
        <div className="glass-card rounded-[3rem] overflow-hidden border border-white/10">
          <div className="aspect-square md:aspect-video bg-cover bg-center" style={{ backgroundImage: `url('${item.image}')` }}></div>
          <div className="p-10 md:p-16">
            <h1 className="text-4xl md:text-3xl font-black tracking-tight mb-6">{item.title}</h1>
            <RichText className="text-xl text-slate-400 leading-relaxed markdown-compact" text={item.description} />
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

const MediaDetail = () => {
  const { id } = useParams();
  const { mediaItems, site } = useData();
  const item = mediaItems.find((m: any) => m.id === id);

  if (!item) return <div className="py-20 text-center">{site.media.notFound}</div>;

  return (
    <PageWrapper>
      <div className="py-10 max-w-5xl mx-auto">
        <Link to="/media" className="flex items-center gap-2 primary-text-color font-bold uppercase text-xs tracking-widest mb-8 hover:-translate-x-1 transition-transform inline-flex">
          <ArrowRight className="size-4 rotate-180" /> {site.media.back}
        </Link>
        <div className="glass-card rounded-[3rem] overflow-hidden border border-white/10">
          {item.type === "video" && (
            <div className="aspect-video bg-slate-900 flex items-center justify-center relative">
              {item.videoUrl ? (
                <iframe
                  src={videoEmbedUrl(item.videoUrl)}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                ></iframe>
              ) : (
                <>
                  <div className="absolute inset-0 bg-cover bg-center opacity-40" style={{ backgroundImage: `url('${videoThumbnail(item)}')` }}></div>
                  <div className="size-24 rounded-full bg-primary text-white flex items-center justify-center shadow-2xl relative z-10">
                    <PlayCircle className="size-12" />
                  </div>
                </>
              )}
            </div>
          )}
          <div className="p-10 md:p-16">
            <span className="primary-text-color font-bold uppercase tracking-[0.3em] text-sm mb-4 block">{item.type === "video" ? site.media.videoLabel : site.media.audioLabel}</span>
            <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-4">{item.title}</h1>
            {item.subtitle && <p className="text-xl text-slate-400 mb-8">{item.subtitle}</p>}
            {/* The audio player shows the length itself */}
            {item.duration && !item.audioUrl && <p className="text-slate-500 font-mono mb-8">{site.media.durationLabel}: {item.duration}</p>}

            {item.type === "audio" && item.audioUrl && (
              <div className="p-8 glass rounded-2xl border border-white/5 mb-10">
                <div className="flex items-center gap-4 mb-6">
                  <div className="size-2 bg-primary rounded-full animate-pulse"></div>
                  <span className="text-sm font-bold uppercase tracking-widest">{site.media.nowPlaying}</span>
                </div>
                <audio controls src={item.audioUrl} className="w-full accent-primary">
                  {site.media.audioUnsupported}
                </audio>
              </div>
            )}

            <RichText className="text-slate-300 leading-relaxed" text={item.body} />
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

const RepertoireDetail = () => {
  const { id } = useParams();
  const { repertoireItems, site } = useData();
  const item = repertoireItems.find((r: any) => r.id === id);

  if (!item) return <div className="py-20 text-center">{site.repertoire.notFound}</div>;

  return (
    <PageWrapper>
      <div className="py-10 max-w-4xl mx-auto">
        <Link to="/repertoire" className="flex items-center gap-2 primary-text-color font-bold uppercase text-xs tracking-widest mb-8 hover:-translate-x-1 transition-transform inline-flex">
          <ArrowRight className="size-4 rotate-180" /> {site.repertoire.back}
        </Link>
        <div className="glass-card rounded-[3rem] p-10 md:p-16 border border-white/10">
          <span className="primary-text-color font-bold uppercase tracking-[0.3em] text-sm mb-4 block">{item.composer}</span>
          <h1 className="text-5xl md:text-7xl font-black tracking-tight mb-6 leading-tight">
            {item.type === "opera" ? item.role : item.work || item.role}
          </h1>
          {item.opera && <p className="text-2xl italic text-slate-400 mb-10">{site.repertoire.fromLabel} {item.opera}</p>}
          
          <div className="space-y-12">
            <section>
              <h3 className="text-2xl font-bold border-b border-white/5 pb-4 mb-6">{site.repertoire.aboutTitle}</h3>
              <RichText className="text-lg text-slate-300 leading-relaxed" text={item.body} />
            </section>
            
            {(item.firstPerformance || item.notableProduction) && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {item.firstPerformance && (
              <div className="glass p-8 rounded-2xl border border-white/5">
                <h4 className="font-bold mb-2">{site.repertoire.firstPerformanceTitle}</h4>
                <p className="text-slate-400">{item.firstPerformance}</p>
              </div>
              )}
              {item.notableProduction && (
              <div className="glass p-8 rounded-2xl border border-white/5">
                <h4 className="font-bold mb-2">{site.repertoire.notableProductionTitle}</h4>
                <p className="text-slate-400">{item.notableProduction}</p>
              </div>
              )}
            </section>
            )}
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

const Layout = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { footerData, menuData, site, refreshData } = useData();

  useEffect(() => {
    document.title = site.global.siteTitle;
  }, [site.global.siteTitle]);

  // Close menu when location changes
  useEffect(() => {
    setIsMenuOpen(false);
  }, [location]);

  // Prevent scrolling when menu is open
  useEffect(() => {
    const root = document.getElementById('root');
    if (root) {
      root.style.overflowY = isMenuOpen ? 'hidden' : 'auto';
    }
  }, [isMenuOpen]);

  const menuItems = Array.isArray(menuData?.items) && menuData.items.length > 0
    ? menuData.items
    : defaultMenuItems;
  // "display" comes from Sveltia; older menu data without it keeps the original buttons
  const actionLinks = new Set(["/repertoire", "/contact"]);
  const menuDisplay = (item: { link: string; display?: string }) =>
    item.display || (item.link === "/contact" ? "primary-button" : actionLinks.has(item.link) ? "button" : "link");
  const navItems = menuItems.filter((item: { name: string; link: string }) => menuDisplay(item) === "link");
  const ctaItems = menuItems.filter((item: { name: string; link: string }) => menuDisplay(item) !== "link");
  
  return (
    <div className="relative min-h-screen gradient-bg selection:bg-primary selection:text-white">
      {/* Background Glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-primary/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/10 rounded-full blur-[100px] pointer-events-none"></div>

      <div className="layout-container flex flex-col min-h-screen">
        {/* Header */}
        <header className="sticky top-0 z-50 px-6 py-4 flex items-center justify-between glass mx-4 mt-4 rounded-xl">
          <Link to="/" className="flex items-center gap-3">
            <div className="text-primary">
              <Music className="size-8" />
            </div>
            <div className="flex flex-col">
              <h2 className="text-lg font-black leading-none tracking-tight uppercase">{site.global.siteName}</h2>
              <span className="text-[10px] uppercase tracking-[0.2em] primary-text-color opacity-80 font-bold">{site.global.siteSubtitle}</span>
            </div>
          </Link>
          
          <nav className="hidden lg:flex items-center gap-8">
            {navItems.map((item) => (
              <Link 
                key={item.name} 
                to={item.link} 
                className={`text-sm font-medium transition-colors ${location.pathname === item.link ? 'primary-text-color' : 'primary-text-color-hover'}`}
              >
                {item.name}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden lg:flex gap-3">
              {ctaItems.map((item: { name: string; link: string }) => {
                const ctaClass = menuDisplay(item) === 'primary-button' ? 'cta-contact-button' : 'cta-repertoire-button';

                return (
                  <Link key={item.link} to={item.link} className={ctaClass}>
                    {item.name}
                  </Link>
                );
              })}
            </div>
            
            {/* Hamburger Button */}
            <button 
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="lg:hidden size-10 flex items-center justify-center rounded-lg glass hover:bg-white/10 transition-all text-white"
            >
              {isMenuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
            </button>
          </div>
        </header>

        {/* Mobile Menu Overlay */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              initial={{ opacity: 0, x: '100%' }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-0 z-40 lg:hidden bg-[#0A141F]/95 backdrop-blur-xl flex flex-col p-8 pt-24"
            >
              <nav className="flex flex-col gap-6">
                {navItems.map((item) => (
                  <Link 
                    key={item.name} 
                    to={item.link} 
                    className={`text-2xl font-black tracking-tight transition-colors ${location.pathname === item.link ? 'primary-text-color' : 'text-white primary-text-color-hover'}`}
                  >
                    {item.name}
                  </Link>
                ))}
                {ctaItems.length > 0 && <div className="h-px bg-white/10 my-4"></div>}
                {ctaItems.map((item: { name: string; link: string }) => (
                  <Link 
                    key={item.link}
                    to={item.link} 
                    className={`text-2xl font-black tracking-tight transition-colors ${location.pathname === item.link ? 'primary-text-color' : 'text-white primary-text-color-hover'}`}
                  >
                    {item.name}
                  </Link>
                ))}
              </nav>

              <div className="mt-auto flex gap-6">
                {site.global.emailLink && (
                  <a href={site.global.emailLink} className="size-12 rounded-xl glass flex items-center justify-center text-slate-400 hover:text-primary transition-all">
                    <Mail className="size-6" />
                  </a>
                )}
                {site.global.rssLink && (
                  <a href={site.global.rssLink} className="size-12 rounded-xl glass flex items-center justify-center text-slate-400 hover:text-primary transition-all">
                    <Rss className="size-6" />
                  </a>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1 px-6 max-w-7xl mx-auto w-full pt-8 pb-20">
          <AnimatePresence mode="wait">
            {children}
          </AnimatePresence>
        </main>

        {/* Footer */}
        <footer className="mt-auto px-6 py-12 glass border-t border-white/5">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="flex flex-col items-center md:items-start gap-2">
              <div className="flex items-center gap-2">
                <Music className="size-6 text-primary" />
                <h2 className="text-lg font-black tracking-tight uppercase">{site.global.siteName}</h2>
              </div>
              <p className="text-xs text-slate-500 uppercase tracking-[0.3em]">{footerData.copyright}</p>
            </div>
            
            <div className="flex flex-wrap justify-center gap-8 text-sm font-medium text-slate-400">
              {footerData.links.map((link: { name: string; url: string }) => {
                const isExternal = /^https?:\/\//.test(link.url);
                return isExternal ? (
                  <a key={link.url} href={link.url} className="primary-text-color-hover transition-colors" target="_blank" rel="noreferrer">{link.name}</a>
                ) : (
                  <Link key={link.url} to={link.url} className="primary-text-color-hover transition-colors">{link.name}</Link>
                );
              })}
            </div>

            <div className="flex gap-4">
              <Link to="/contact" className="size-10 rounded-lg glass-card flex items-center justify-center hover:bg-primary/20 transition-all text-slate-400 hover:text-primary">
                <Mail className="size-4" />
              </Link>
              {site.global.rssLink && (
                <a href={site.global.rssLink} className="size-10 rounded-lg glass-card flex items-center justify-center hover:bg-primary/20 transition-all text-slate-400 hover:text-primary">
                  <Rss className="size-4" />
                </a>
              )}
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default function App() {
  const [homeData, setHomeData] = useState(initialHome);
  const [profileData, setProfileData] = useState(initialProfile);
  const [contactData, setContactData] = useState(initialContact);
  const [footerData, setFooterData] = useState(initialFooter);
  const [menuData, setMenuData] = useState(initialMenu);
  const [site, setSite] = useState(defaultSite);
  const [news, setNews] = useState<any[]>([]);
  const [performances, setPerformances] = useState<any[]>([]);
  const [galleryItems, setGalleryItems] = useState<any[]>([]);
  const [mediaItems, setMediaItems] = useState<any[]>([]);
  const [repertoireItems, setRepertoireItems] = useState<any[]>([]);
  const [cds, setCds] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [pages, setPages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadData = async () => {
    setLoading(true);
    try {
      const timestamp = Date.now();
      console.log(`Fetching data with timestamp: ${timestamp}`);
      const [
        home, profile, contact, footer, menu, siteData,
        newsData, perfData, galleryData, mediaData, repData, cdsData, booksData, pagesData
      ] = await Promise.all([
        fetchJson('home.json'),
        fetchJson('profile.json'),
        fetchJson('contact.json'),
        fetchJson('footer.json'),
        fetchJson('menu.json'),
        fetchJson('site.json').catch(() => ({})),
        fetchCollection('news'),
        fetchCollection('performances'),
        fetchCollection('gallery'),
        fetchCollection('media'),
        fetchCollection('repertoire'),
        fetchCollection('cds'),
        fetchCollection('books'),
        fetchCollection('pages')
      ]);

      console.log("Data fetched successfully:", { home, profile });
      setHomeData(home);
      setProfileData(profile);
      setContactData(contact);
      setFooterData(footer);
      setMenuData(menu);
      setSite(mergeSite(siteData));
      // Newest news first (undated last)
      setNews([...newsData].sort((a: any, b: any) => String(b.date || "").localeCompare(String(a.date || ""))));
      // Derive month/day from the CMS date field and show the earliest performances first (undated last)
      const sortedPerformances = perfData
        .map((perf: any) => {
          const [, month, day] = String(perf.date || "").split("-");
          return month && day ? { ...perf, month: String(Number(month)), day: String(Number(day)) } : perf;
        })
        .sort((a: any, b: any) => String(a.date || "9999").localeCompare(String(b.date || "9999")));
      setPerformances(sortedPerformances);
      setGalleryItems(galleryData);
      setMediaItems(mediaData);
      setRepertoireItems(repData);
      setCds(cdsData);
      setBooks(booksData);
      setPages(pagesData);
    } catch (error) {
      console.error("Error loading live data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  if (loading && refreshKey === 0) {
    return (
      <div className="min-h-screen bg-[#0A141F] text-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="size-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-400 font-bold tracking-widest uppercase text-xs">Loading Live Content...</p>
        </div>
      </div>
    );
  }

  const dataValue = {
    homeData, profileData, contactData, footerData, menuData, site,
    news, performances, galleryItems, mediaItems, repertoireItems, cds, books, pages,
    refreshData: () => setRefreshKey(prev => prev + 1)
  };

  return (
    <DataContext.Provider value={dataValue}>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/schedule" element={<Schedule />} />
            <Route path="/schedule/:id" element={<PerformanceDetail />} />
            <Route path="/news" element={<News />} />
            <Route path="/news/:id" element={<NewsDetail />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/gallery/:id" element={<GalleryDetail />} />
            <Route path="/media" element={<Media />} />
            <Route path="/media/:id" element={<MediaDetail />} />
            <Route path="/cd" element={<CD />} />
            <Route path="/cd/:id" element={<CDDetail />} />
            <Route path="/books" element={<Books />} />
            <Route path="/books/:id" element={<BookDetail />} />
            <Route path="/repertoire" element={<Repertoire />} />
            <Route path="/repertoire/:id" element={<RepertoireDetail />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/page/:id" element={<CustomPage />} />
            {/* Short address for custom pages (/lessons); the fixed routes above take precedence */}
            <Route path="/:id" element={<CustomPage />} />
          </Routes>
        </Layout>
      </HashRouter>
    </DataContext.Provider>
  );
}
