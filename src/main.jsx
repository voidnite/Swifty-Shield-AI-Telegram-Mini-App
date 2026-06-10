import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  AlertTriangle,
  Bell,
  ChevronLeft,
  CircleDollarSign,
  CopyCheck,
  Gauge,
  Home,
  LineChart,
  Plus,
  ScanLine,
  Shield,
  ShieldAlert,
  Trash2,
  Wallet
} from "lucide-react";
import {
  firebaseEnabled,
  getAlerts,
  getUserKey,
  removeAlert,
  saveAlert,
  saveScanHistory,
  saveWalletCheckHistory,
  updateAlert
} from "./lib/firebase";
import { getTelegramWebApp, initTelegramApp, showTelegramAlert, triggerHaptic } from "./lib/telegram";
import "./styles.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5050";

const mockWallets = [
  { wallet_type: "btc", blockchain: "Bitcoin", balance: 0.42, address: "bc1q8x...44k9" },
  { wallet_type: "ethereum", blockchain: "Ethereum", balance: 3.81, address: "0x87a1...2B90" },
  { wallet_type: "usdt", blockchain: "Tether", balance: 1840, address: "0x2345...cE21" }
];

const mockTransactions = [
  { id: "tx-1", wallet_type: "usdt", type: "Receive", amount: "500 USDT", date: "Today", status: "Completed" },
  { id: "tx-2", wallet_type: "btc", type: "Swap", amount: "0.02 BTC", date: "Yesterday", status: "Completed" },
  { id: "tx-3", wallet_type: "usdt", type: "Send", amount: "100 USDT", date: "Jun 6", status: "Review" }
];

function App() {
  const [screen, setScreen] = useState("splash");
  const [telegram, setTelegram] = useState(() => initTelegramApp());
  const [analysis, setAnalysis] = useState(null);
  const [walletRisk, setWalletRisk] = useState(null);
  const [alerts, setAlerts] = useState([{ id: "demo-alert", coin: "BTC", target: "120000" }]);
  const [user, setUser] = useState({ first_name: "Team Winner", username: "swifty_user" });
  const [wallets, setWallets] = useState(mockWallets);
  const [transactions, setTransactions] = useState(mockTransactions);

  const nav = (next) => {
    triggerHaptic();
    setScreen(next);
  };
  const userKey = useMemo(() => getUserKey(user), [user]);

  useEffect(() => {
    const telegramApp = initTelegramApp();
    setTelegram(telegramApp);
    if (telegramApp.user) {
      setUser({
        chat_id: telegramApp.user.id,
        first_name: telegramApp.user.first_name,
        username: telegramApp.user.username
      });
    }
  }, []);

  useEffect(() => {
    const webApp = getTelegramWebApp();
    if (!webApp?.BackButton) return;

    const goBack = () => nav(screen === "dashboard" ? "splash" : "dashboard");
    if (screen === "splash") {
      webApp.BackButton.hide();
    } else {
      webApp.BackButton.show();
      webApp.BackButton.onClick(goBack);
    }

    return () => {
      webApp.BackButton.offClick?.(goBack);
    };
  }, [screen]);

  const totalBalance = useMemo(() => {
    const prices = { btc: 67000, ethereum: 3600, usdt: 1 };
    return wallets.reduce((sum, wallet) => sum + Number(wallet.balance || 0) * (prices[wallet.wallet_type] || 1), 0);
  }, [wallets]);

  async function refreshSwiftyExData() {
    try {
      const [meRes, walletsRes, txRes] = await Promise.all([
        fetch(`${API_BASE}/api/swiftyex/me`, postBody({ initData: telegram.initData })),
        fetch(`${API_BASE}/api/swiftyex/wallets`, postBody({ initData: telegram.initData })),
        fetch(`${API_BASE}/api/swiftyex/transactions`, postBody({ initData: telegram.initData, page: 1, wallet_type: "" }))
      ]);
      const [me, walletData, txData] = await Promise.all([meRes.json(), walletsRes.json(), txRes.json()]);
      if (me?.first_name || me?.username) setUser(me);
      if (Array.isArray(walletData?.wallets)) setWallets(walletData.wallets);
      if (Array.isArray(txData?.transactions)) setTransactions(txData.transactions);
    } catch {
      setWallets(mockWallets);
      setTransactions(mockTransactions);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadFirebaseAlerts() {
      if (!firebaseEnabled) return;
      try {
        const savedAlerts = await getAlerts(userKey);
        if (active && savedAlerts.length) setAlerts(savedAlerts);
      } catch (error) {
        console.warn("Firebase alerts unavailable", error);
      }
    }

    loadFirebaseAlerts();
    return () => {
      active = false;
    };
  }, [userKey]);

  async function addAlert(alert) {
    const optimisticAlert = { id: crypto.randomUUID(), ...alert };
    setAlerts((currentAlerts) => [optimisticAlert, ...currentAlerts]);
    try {
      const saved = await saveAlert(userKey, alert);
      setAlerts((currentAlerts) =>
        currentAlerts.map((item) => (item.id === optimisticAlert.id ? saved : item))
      );
    } catch (error) {
      console.warn("Alert saved locally only", error);
    }
  }

  async function deleteAlert(alertId) {
    setAlerts((currentAlerts) => currentAlerts.filter((alert) => alert.id !== alertId));
    try {
      await removeAlert(userKey, alertId);
    } catch (error) {
      console.warn("Firebase alert delete unavailable", error);
    }
  }

  async function editAlert(alertId, alert) {
    setAlerts((currentAlerts) =>
      currentAlerts.map((item) => (item.id === alertId ? { ...item, ...alert } : item))
    );
    try {
      await updateAlert(userKey, alertId, alert);
    } catch (error) {
      console.warn("Firebase alert update unavailable", error);
    }
  }

  const commonProps = {
    nav,
    analysis,
    setAnalysis,
    walletRisk,
    setWalletRisk,
    alerts,
    setAlerts,
    addAlert,
    deleteAlert,
    editAlert,
    userKey,
    telegram,
    user,
    wallets,
    transactions,
    totalBalance,
    refreshSwiftyExData
  };

  return (
    <main className="app-shell">
      <div className="phone-frame">
        {screen !== "splash" && <TopBar screen={screen} nav={nav} />}
        {screen === "splash" && <Splash nav={nav} />}
        {screen === "dashboard" && <Dashboard {...commonProps} />}
        {screen === "scam" && <ScamDetector {...commonProps} />}
        {screen === "result" && <AnalysisResult {...commonProps} />}
        {screen === "wallet" && <WalletChecker {...commonProps} />}
        {screen === "alerts" && <SmartAlerts {...commonProps} />}
        {screen === "insights" && <Insights {...commonProps} />}
      </div>
    </main>
  );
}

function postBody(body) {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  };
}

function Logo({ compact = false }) {
  return (
    <div className={compact ? "logo compact" : "logo"}>
      <span className="logo-mark"><Shield /></span>
      <span>
        <strong>Swifty Shield</strong>
        <small>AI</small>
      </span>
    </div>
  );
}

function TopBar({ screen, nav }) {
  const titles = {
    dashboard: "Dashboard",
    scam: "Scam Detector",
    result: "AI Result",
    wallet: "Wallet Checker",
    alerts: "Smart Alerts",
    insights: "Activity Insights"
  };
  return (
    <header className="top-bar">
      <button className="icon-button" onClick={() => nav(screen === "dashboard" ? "splash" : "dashboard")} aria-label="Back">
        <ChevronLeft size={20} />
      </button>
      <span>{titles[screen]}</span>
      <button className="icon-button" onClick={() => nav("dashboard")} aria-label="Home">
        <Home size={19} />
      </button>
    </header>
  );
}

function Splash({ nav }) {
  return (
    <section className="screen splash-screen">
      <div className="orbital-grid" />
      <div className="splash-content">
        <Logo />
        <div className="shield-hero">
          <ShieldAlert size={68} />
          <span className="pulse-ring" />
        </div>
        <h1>Protecting your crypto journey.</h1>
        <p>AI-powered scam detection and personalized alerts, users can trade more safely and confidently.</p>
      </div>
      <button className="primary-button" onClick={() => nav("dashboard")}>Get Started</button>
    </section>
  );
}

function Dashboard({ nav, user, wallets, totalBalance, refreshSwiftyExData, telegram }) {
  const actions = [
    { label: "Scan Message", icon: ScanLine, screen: "scam", note: "Detect scam language" },
    { label: "Check Wallet Address", icon: Wallet, screen: "wallet", note: "Analyze wallet risk" },
    { label: "Smart Alerts", icon: Bell, screen: "alerts", note: "Track price targets" },
    { label: "Activity Insights", icon: LineChart, screen: "insights", note: "SwiftyEx patterns" }
  ];
  return (
    <section className="screen">
      <div className="dashboard-head">
        <div>
          <p className="eyebrow">Welcome back</p>
          <h2>{user?.first_name || user?.username || "Swifty user"}</h2>
          <span className={telegram.isTelegram ? "miniapp-chip live" : "miniapp-chip"}>
            {telegram.isTelegram ? `Telegram Mini App · ${telegram.platform}` : "Web preview mode"}
          </span>
        </div>
        <Logo compact />
      </div>

      <div className="balance-card">
        <span>Total balance</span>
        <strong>${totalBalance.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
        <div>
          <small>{wallets.length} wallets connected</small>
          <button onClick={refreshSwiftyExData}>Sync</button>
        </div>
      </div>

      <div className="action-grid">
        {actions.map(({ label, icon: Icon, screen, note }) => (
          <button className="action-card" key={label} onClick={() => nav(screen)}>
            <Icon size={24} />
            <strong>{label}</strong>
            <span>{note}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function ScamDetector({ nav, setAnalysis, userKey }) {
  const [message, setMessage] = useState("Send 100 USDT and receive 500 USDT instantly.");
  const [loading, setLoading] = useState(false);

  async function analyze() {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/analyze-message`, postBody({ message }));
      const result = await res.json();
      setAnalysis(result);
      triggerHaptic(result.level === "High" ? "warning" : "success");
      await saveScanHistory(userKey, { message, result });
    } catch {
      const result = localMessageRisk(message);
      setAnalysis(result);
      await saveScanHistory(userKey, { message, result }).catch(() => {});
    } finally {
      setLoading(false);
      nav("result");
    }
  }

  return (
    <section className="screen form-screen">
      <div className="feature-icon"><ScanLine /></div>
      <h2>Paste suspicious message</h2>
      <textarea value={message} onChange={(event) => setMessage(event.target.value)} />
      <button className="primary-button" onClick={analyze} disabled={!message.trim() || loading}>
        {loading ? "Analyzing..." : "Analyze Risk"}
      </button>
    </section>
  );
}

function AnalysisResult({ nav, analysis }) {
  const result = analysis || localMessageRisk("Guaranteed return today. Send USDT now.");
  const levelClass = result.level.toLowerCase();
  return (
    <section className="screen result-screen">
      <div className={`risk-meter ${levelClass}`}>
        <Gauge size={34} />
        <strong>{result.score}/100</strong>
        <span>{result.level} Risk</span>
      </div>
      <div className="risk-tabs">
        {["Safe", "Medium", "High"].map((level) => (
          <span className={result.level === level ? "active" : ""} key={level}>{level}</span>
        ))}
      </div>
      <div className="explanation-card">
        <h3>AI Explanation</h3>
        {result.reasons.map((reason) => (
          <p key={reason}><AlertTriangle size={16} />{reason}</p>
        ))}
      </div>
      <div className="button-row">
        <button className="secondary-button" onClick={() => nav("scam")}>Analyze Another</button>
        <button className="primary-button" onClick={() => nav("insights")}>Learn More</button>
      </div>
    </section>
  );
}

function WalletChecker({ walletRisk, setWalletRisk, userKey }) {
  const [address, setAddress] = useState("0x23456789aBCdEF0123456789abcDEF0123456789");
  const [loading, setLoading] = useState(false);

  async function analyzeWallet() {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/analyze-wallet`, postBody({ address }));
      const result = await res.json();
      setWalletRisk(result);
      triggerHaptic(result.level === "High" ? "warning" : "success");
      await saveWalletCheckHistory(userKey, { address, result });
    } catch {
      const result = localWalletRisk(address);
      setWalletRisk(result);
      await saveWalletCheckHistory(userKey, { address, result }).catch(() => {});
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="screen form-screen">
      <div className="feature-icon"><Wallet /></div>
      <h2>Analyze wallet address</h2>
      <input value={address} onChange={(event) => setAddress(event.target.value)} />
      <button className="primary-button" onClick={analyzeWallet} disabled={!address.trim() || loading}>
        {loading ? "Checking..." : "Analyze Wallet"}
      </button>
      {walletRisk && (
        <div className="explanation-card">
          <h3>{walletRisk.level} Risk</h3>
          {walletRisk.reasons.map((reason) => (
            <p key={reason}><AlertTriangle size={16} />{reason}</p>
          ))}
        </div>
      )}
    </section>
  );
}

function SmartAlerts({ alerts, addAlert, deleteAlert, editAlert }) {
  const [coin, setCoin] = useState("BTC");
  const [target, setTarget] = useState("120000");
  const [editingAlertId, setEditingAlertId] = useState(null);
  const [notice, setNotice] = useState("");

  function createAlert() {
    if (!target.trim()) return;
    if (editingAlertId) {
      editAlert(editingAlertId, { coin, target });
      showAlertNotice(`${coin} alert updated for $${Number(target).toLocaleString()}`);
      setEditingAlertId(null);
    } else {
      addAlert({ coin, target });
      showAlertNotice(`${coin} alert created for $${Number(target).toLocaleString()}`);
    }
    setTarget("");
  }

  function startEditing(alert) {
    setCoin(alert.coin);
    setTarget(String(alert.target));
    setEditingAlertId(alert.id);
    setNotice("Editing alert. Update the target price above.");
    requestAnimationFrame(() => {
      document.getElementById("target-price-input")?.focus();
    });
  }

  async function showAlertNotice(message) {
    setNotice(message);
    triggerHaptic("success");
    showTelegramAlert(message);
    window.setTimeout(() => setNotice(""), 3800);

    if (!("Notification" in window)) return;
    if (Notification.permission === "granted") {
      new Notification("Swifty Shield AI", { body: message });
      return;
    }
    if (Notification.permission === "default") {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        new Notification("Swifty Shield AI", { body: message });
      }
    }
  }

  return (
    <section className="screen form-screen">
      <div className="feature-icon"><Bell /></div>
      <h2>{editingAlertId ? "Edit price alert" : "Create price alert"}</h2>
      {notice && <div className="notice-banner">{notice}</div>}
      <div className="field-row">
        <select value={coin} onChange={(event) => setCoin(event.target.value)}>
          <option>BTC</option>
          <option>ETH</option>
          <option>USDT</option>
        </select>
        <input
          id="target-price-input"
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          placeholder="Target price"
        />
      </div>
      <button className="primary-button" onClick={createAlert}>
        <Plus size={18} />{editingAlertId ? "Update Alert" : "Create Alert"}
      </button>
      <div className="list-card">
        <h3>Saved Alerts</h3>
        {alerts.map((alert, index) => (
          <div className="alert-item" key={alert.id || `${alert.coin}-${alert.target}-${index}`}>
            <CircleDollarSign size={18} />
            <span>{alert.coin} hits ${Number(alert.target).toLocaleString()}</span>
            <button onClick={() => startEditing(alert)}>Edit</button>
            <button aria-label="Delete" onClick={() => deleteAlert(alert.id)}>
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function Insights({ transactions }) {
  return (
    <section className="screen">
      <div className="insight-hero">
        <Activity />
        <div>
          <p className="eyebrow">SwiftyEx connected</p>
          <h2>Activity & Insights</h2>
        </div>
      </div>
      <div className="list-card">
        <h3>Recent transactions</h3>
        {transactions.map((tx) => (
          <div className="transaction-item" key={tx.id || `${tx.wallet_type}-${tx.amount}-${tx.date}`}>
            <CopyCheck size={18} />
            <div>
              <strong>{tx.type || "Transaction"}</strong>
              <span>{tx.amount || tx.wallet_type} · {tx.date || tx.created_at || "Recent"}</span>
            </div>
            <small>{tx.status || "Done"}</small>
          </div>
        ))}
      </div>
      <div className="explanation-card">
        <h3>AI-generated insights</h3>
        <p><LineChart size={16} />Most traded asset: USDT</p>
        <p><LineChart size={16} />65% of your activity is USDT-related</p>
        <p><LineChart size={16} />Consider enabling alerts for BTC volatility</p>
      </div>
    </section>
  );
}

function localMessageRisk(message) {
  const text = message.toLowerCase();
  const checks = [
    { hit: /guaranteed|receive|double|profit|returns/.test(text), reason: "Guaranteed returns detected." },
    { hit: /instant|now|urgent|today|limited/.test(text), reason: "Urgency language detected." },
    { hit: /send|usdt|wallet|airdrop|claim/.test(text), reason: "Common scam pattern identified." }
  ];
  const reasons = checks.filter((check) => check.hit).map((check) => check.reason);
  const score = Math.min(100, 20 + reasons.length * 26 + (text.length > 80 ? 8 : 0));
  return {
    score,
    level: score >= 75 ? "High" : score >= 45 ? "Medium" : "Safe",
    reasons: reasons.length ? reasons : ["No major scam pattern detected."]
  };
}

function localWalletRisk(address) {
  const short = address.length < 24;
  const repeated = /(.)\1{5,}/.test(address);
  const score = 25 + (short ? 25 : 0) + (repeated ? 30 : 12);
  return {
    level: score >= 70 ? "High" : score >= 45 ? "Medium" : "Low",
    reasons: [
      short ? "Address format looks incomplete." : "Unknown source.",
      repeated ? "Suspicious repeated pattern." : "New wallet.",
      "Suspicious activity requires external verification."
    ]
  };
}

createRoot(document.getElementById("root")).render(<App />);
