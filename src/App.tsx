import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  LogOut,
  RefreshCcw,
  Send,
  Sparkles,
  Wallet,
  Waves,
} from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import * as freighterApi from "@stellar/freighter-api";
import {
  Asset,
  BASE_FEE,
  Horizon,
  Memo,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";

const server = new Horizon.Server("https://horizon-testnet.stellar.org");
const networkPassphrase = Networks.TESTNET;
const explorerBaseUrl = "https://stellar.expert/explorer/testnet/tx";
const freighter = freighterApi as typeof freighterApi & {
  getPublicKey?: () => Promise<FreighterResponse<string>>;
};

type Notice = {
  kind: "success" | "error" | "info";
  title: string;
  message: string;
  hash?: string;
};

type FreighterResponse<T> = T | { error?: string; publicKey?: string; address?: string; signedTxXdr?: string };

function unwrapBoolean(response: FreighterResponse<boolean>): boolean {
  if (typeof response === "boolean") {
    return response;
  }

  return Boolean((response as { isConnected?: boolean }).isConnected);
}

function unwrapPublicKey(response: FreighterResponse<string>): string {
  if (typeof response === "string") {
    return response;
  }

  if (response.error) {
    throw new Error(response.error);
  }

  const publicKey = response.publicKey ?? response.address;
  if (!publicKey) {
    throw new Error("Freighter did not return a public key.");
  }

  return publicKey;
}

function unwrapSignedXdr(response: FreighterResponse<string>): string {
  if (typeof response === "string") {
    return response;
  }

  if (response.error) {
    throw new Error(response.error);
  }

  if (!response.signedTxXdr) {
    throw new Error("Freighter did not return a signed transaction.");
  }

  return response.signedTxXdr;
}

function shortenKey(value: string) {
  return `${value.slice(0, 6)}...${value.slice(-6)}`;
}

function formatXlm(value: string | null) {
  if (!value) {
    return "0.0000000";
  }

  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 7,
  });
}

export default function App() {
  const [publicKey, setPublicKey] = useState("");
  const [balance, setBalance] = useState<string | null>(null);
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("White Belt testnet payment");
  const [notice, setNotice] = useState<Notice>({
    kind: "info",
    title: "Ready for testnet",
    message: "Connect Freighter to view your balance and send test XLM.",
  });
  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  const isConnected = Boolean(publicKey);
  const canSend = isConnected && destination.trim().length > 0 && Number(amount) > 0;

  const balanceLabel = useMemo(() => `${formatXlm(balance)} XLM`, [balance]);

  const fetchBalance = useCallback(
    async (accountId = publicKey) => {
      if (!accountId) {
        return;
      }

      setLoadingAction("balance");
      try {
        const account = await server.loadAccount(accountId);
        const nativeBalance = account.balances.find((item) => item.asset_type === "native");
        setBalance(nativeBalance?.balance ?? "0");
        setNotice({
          kind: "success",
          title: "Balance refreshed",
          message: "Your testnet XLM balance is up to date.",
        });
      } catch (error) {
        setBalance(null);
        setNotice({
          kind: "error",
          title: "Balance unavailable",
          message:
            error instanceof Error
              ? error.message
              : "This account may need testnet funding before Horizon can load it.",
        });
      } finally {
        setLoadingAction(null);
      }
    },
    [publicKey],
  );

  const connectWallet = async () => {
    setLoadingAction("connect");
    try {
      const connected = unwrapBoolean(await freighter.isConnected());
      if (!connected) {
        throw new Error("Install or unlock Freighter, then switch it to Stellar Testnet.");
      }

      const requestAccess = freighter.requestAccess ?? freighter.getPublicKey;
      if (!requestAccess) {
        throw new Error("This Freighter API version does not expose wallet access.");
      }

      const walletKey = unwrapPublicKey(await requestAccess());
      setPublicKey(walletKey);
      setNotice({
        kind: "success",
        title: "Wallet connected",
        message: `${shortenKey(walletKey)} is connected on Stellar Testnet.`,
      });
      await fetchBalance(walletKey);
    } catch (error) {
      setNotice({
        kind: "error",
        title: "Connection failed",
        message: error instanceof Error ? error.message : "Unable to connect Freighter.",
      });
    } finally {
      setLoadingAction(null);
    }
  };

  const disconnectWallet = () => {
    setPublicKey("");
    setBalance(null);
    setNotice({
      kind: "info",
      title: "Wallet disconnected",
      message: "Your account has been cleared from this browser session.",
    });
  };

  const fundAccount = async () => {
    if (!publicKey) {
      return;
    }

    setLoadingAction("fund");
    try {
      const response = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`);
      if (!response.ok) {
        throw new Error("Friendbot could not fund this account. It may already have testnet XLM.");
      }

      await fetchBalance(publicKey);
      setNotice({
        kind: "success",
        title: "Testnet XLM requested",
        message: "Friendbot funded the connected wallet. Balance refreshed.",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        title: "Funding failed",
        message: error instanceof Error ? error.message : "Unable to request testnet XLM.",
      });
    } finally {
      setLoadingAction(null);
    }
  };

  const sendPayment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSend) {
      return;
    }

    setLoadingAction("send");
    try {
      const sourceAccount = await server.loadAccount(publicKey);
      const fee = await server.fetchBaseFee();
      const transaction = new TransactionBuilder(sourceAccount, {
        fee: String(fee || BASE_FEE),
        networkPassphrase,
      })
        .addOperation(
          Operation.payment({
            destination: destination.trim(),
            asset: Asset.native(),
            amount: Number(amount).toFixed(7),
          }),
        )
        .addMemo(Memo.text(memo.trim().slice(0, 28) || "White Belt"))
        .setTimeout(60)
        .build();

      const signedXdr = unwrapSignedXdr(
        await freighter.signTransaction(transaction.toXDR(), {
          networkPassphrase,
          address: publicKey,
        }),
      );
      const signedTransaction = TransactionBuilder.fromXDR(signedXdr, networkPassphrase);
      const result = await server.submitTransaction(signedTransaction);

      setNotice({
        kind: "success",
        title: "Payment sent",
        message: `${amount} XLM was submitted to the Stellar testnet.`,
        hash: result.hash,
      });
      setAmount("");
      await fetchBalance(publicKey);
    } catch (error) {
      setNotice({
        kind: "error",
        title: "Transaction failed",
        message: error instanceof Error ? error.message : "Freighter or Horizon rejected the transaction.",
      });
    } finally {
      setLoadingAction(null);
    }
  };

  const copyPublicKey = async () => {
    if (!publicKey) {
      return;
    }

    await navigator.clipboard.writeText(publicKey);
    setNotice({
      kind: "success",
      title: "Address copied",
      message: "Your testnet public key is on the clipboard.",
    });
  };

  return (
    <main className="app-shell">
      <section className="hero-band">
        <nav className="topbar" aria-label="Application">
          <div className="brand-mark">
            <Waves size={22} aria-hidden="true" />
            <span>Stellar White Belt</span>
          </div>
          <span className="network-pill">Testnet</span>
        </nav>

        <div className="hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">Level 1 submission dApp</span>
            <h1>Send test XLM with Freighter.</h1>
            <p>
              Connect a wallet, fund it on testnet, inspect the native balance, and submit a live
              Stellar payment with confirmation feedback.
            </p>
            <div className="hero-actions">
              {!isConnected ? (
                <button className="primary-button" onClick={connectWallet} disabled={loadingAction === "connect"}>
                  {loadingAction === "connect" ? <Loader2 className="spin" size={18} /> : <Wallet size={18} />}
                  Connect Freighter
                </button>
              ) : (
                <button className="ghost-button" onClick={disconnectWallet}>
                  <LogOut size={18} />
                  Disconnect
                </button>
              )}
              <a className="text-link" href="https://freighter.app" target="_blank" rel="noreferrer">
                Get Freighter
                <ExternalLink size={15} />
              </a>
            </div>
          </div>

          <aside className="account-panel" aria-label="Connected wallet summary">
            <div className="panel-header">
              <span>Wallet</span>
              <Sparkles size={18} aria-hidden="true" />
            </div>
            <p className="account-key">{isConnected ? shortenKey(publicKey) : "Not connected"}</p>
            <p className="balance-value">{isConnected ? balanceLabel : "-- XLM"}</p>
            <div className="account-actions">
              <button className="icon-button" onClick={() => fetchBalance()} disabled={!isConnected || loadingAction === "balance"} title="Refresh balance">
                {loadingAction === "balance" ? <Loader2 className="spin" size={18} /> : <RefreshCcw size={18} />}
              </button>
              <button className="icon-button" onClick={copyPublicKey} disabled={!isConnected} title="Copy address">
                <Copy size={18} />
              </button>
            </div>
          </aside>
        </div>
      </section>

      <section className="workspace-grid">
        <div className="tool-panel">
          <div className="section-heading">
            <span className="step-badge">01</span>
            <div>
              <h2>Prepare Wallet</h2>
              <p>Use Freighter on Stellar Testnet, then request faucet funds if your account is new.</p>
            </div>
          </div>
          <div className="status-row">
            <span>Connection</span>
            <strong>{isConnected ? "Connected" : "Waiting"}</strong>
          </div>
          <div className="status-row">
            <span>Native balance</span>
            <strong>{isConnected ? balanceLabel : "Connect first"}</strong>
          </div>
          <button className="secondary-button" onClick={fundAccount} disabled={!isConnected || loadingAction === "fund"}>
            {loadingAction === "fund" ? <Loader2 className="spin" size={18} /> : <Sparkles size={18} />}
            Request testnet XLM
          </button>
        </div>

        <form className="tool-panel payment-form" onSubmit={sendPayment}>
          <div className="section-heading">
            <span className="step-badge">02</span>
            <div>
              <h2>Send Payment</h2>
              <p>Submit a native XLM transaction and sign it in Freighter.</p>
            </div>
          </div>

          <label>
            Destination public key
            <input
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
              placeholder="G..."
              autoComplete="off"
            />
          </label>

          <div className="form-split">
            <label>
              Amount
              <input
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="5"
                inputMode="decimal"
              />
            </label>
            <label>
              Memo
              <input value={memo} onChange={(event) => setMemo(event.target.value)} maxLength={28} />
            </label>
          </div>

          <button className="primary-button" disabled={!canSend || loadingAction === "send"}>
            {loadingAction === "send" ? <Loader2 className="spin" size={18} /> : <Send size={18} />}
            Send test XLM
            <ArrowRight size={18} />
          </button>
        </form>

        <div className={`result-panel ${notice.kind}`}>
          <div className="result-icon">
            {notice.kind === "success" ? <CheckCircle2 size={22} /> : <AlertCircle size={22} />}
          </div>
          <div>
            <h2>{notice.title}</h2>
            <p>{notice.message}</p>
            {notice.hash ? (
              <a href={`${explorerBaseUrl}/${notice.hash}`} target="_blank" rel="noreferrer">
                Verify on explorer {shortenKey(notice.hash)}
                <ExternalLink size={15} />
              </a>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}
