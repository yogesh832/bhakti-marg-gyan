import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, Moon, Sun, X } from "lucide-react";
import "./bhakti.css";

export function Lotus() {
  return (
    <svg
      className="lotus"
      aria-hidden="true"
      viewBox="0 0 48 40"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M24 36C14 25 15 15 24 3C33 15 34 25 24 36ZM21 36Q4 35 2 16Q17 16 21 36ZM27 36Q44 35 46 16Q31 16 27 36Z" />
    </svg>
  );
}

export function Brand() {
  return (
    <Link to="/" className="brand">
      <Lotus />
      Bhakti Marg AI
    </Link>
  );
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div className="sheet-title">
          {title}
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function useNight() {
  const [night, setNight] = useState(() => localStorage.getItem("bhakti-theme") === "night");
  useEffect(() => {
    localStorage.setItem("bhakti-theme", night ? "night" : "ivory");
    document.documentElement.dataset.bhakti = night ? "night" : "ivory";
    return () => {
      delete document.documentElement.dataset.bhakti;
    };
  }, [night]);
  return { night, toggle: () => setNight((v) => !v) };
}

export function Header({
  night,
  toggle,
  children,
  openMenu,
}: {
  night: boolean;
  toggle: () => void;
  children?: ReactNode;
  openMenu: () => void;
}) {
  return (
    <header className="bh-header">
      <div>
        <button className="menu-trigger" aria-label="Menu" onClick={openMenu}>
          <Menu />
        </button>
        <Brand />
        <span className="night-caption">Ask from the teachings</span>
        <nav>
          {[
            ["/", "Ask"],
            ["/teachings", "Teachings"],
            ["/about", "About"],
          ].map(([path, label]) => (
            <NavLink key={path} to={path}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="tools">
          <button
            onClick={toggle}
            title={night ? "Light mode" : "Dark mode"}
            aria-label={night ? "Light mode" : "Dark mode"}
          >
            {night ? <Sun /> : <Moon />}
          </button>
          {children}
        </div>
      </div>
    </header>
  );
}

export function PageLinks() {
  return (
    <nav className="page-links">
      <Link to="/">Ask</Link>
      <Link to="/teachings">Teachings</Link>
      <Link to="/about">About Maharaj Ji</Link>
      <Link to="/dashboard">Dashboard</Link>
    </nav>
  );
}

export default function Navbar() {
  const theme = useNight();
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setMenu(false), [pathname]);
  return (
    <div className="bh subnav">
      <Header {...theme} openMenu={() => setMenu(true)}>
        <Link to="/dashboard">Dashboard</Link>
      </Header>
      {menu && (
        <Modal title="Bhakti Marg AI" close={() => setMenu(false)}>
          <PageLinks />
        </Modal>
      )}
    </div>
  );
}
