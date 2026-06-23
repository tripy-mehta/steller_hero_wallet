# Stellar White Belt dApp

**Live Demo:** [https://steller-hero-wallet.vercel.app/](https://steller-hero-wallet.vercel.app/)

A Level 1 White Belt submission for the Stellar frontend challenge. This is a polished testnet payment app that connects to Freighter, displays the connected wallet's native XLM balance, requests testnet XLM through Friendbot, and sends XLM payments on Stellar Testnet.

## Features

- Freighter wallet connection and disconnect flow
- Stellar Testnet configuration
- Connected wallet public key display with copy action
- Native XLM balance fetch and refresh
- Friendbot funding helper for new testnet accounts
- XLM payment form with destination, amount, and memo
- Transaction success and failure feedback
- Stellar Expert testnet link for successful transaction hashes

## Tech Stack

- React
- TypeScript
- Vite
- Stellar SDK
- Freighter API

## Setup Instructions

1. Install [Freighter](https://freighter.app/) and switch it to **Testnet**.
2. Clone the repository.
3. Install dependencies:

```bash
npm install
```

4. Run the app locally:

```bash
npm run dev
```

5. Open the local URL shown in your terminal, usually:

```text
http://localhost:5173
```

## How to Use

1. Click **Connect Freighter** and approve wallet access.
2. Confirm the app displays your connected account and XLM balance.
3. If the account is new, click **Request testnet XLM**.
4. Enter a Stellar testnet destination public key and amount.
5. Click **Send test XLM**, approve the transaction in Freighter, and view the success message with the transaction hash link.

## Screenshots

- **Landing Page:**  
  ![Landing Page](assets/landing%20page.png)

- **Wallet Connected:**  
  ![Wallet Connected](assets/wallet_connected.png)

- **Transaction Signature:**  
  ![Signature for Transaction](assets/signature_for%20transaction.png)

- **Transaction Result:**  
  ![Verify Message](assets/verify_message.png)

## Submission Checklist

- [x] Public GitHub repository ready
- [x] README included
- [x] Project description included
- [x] Setup instructions included
- [x] Freighter wallet setup
- [x] Stellar Testnet usage
- [x] Wallet connect functionality
- [x] Wallet disconnect functionality
- [x] XLM balance fetch and display
- [x] Testnet XLM transaction flow
- [x] Success/failure transaction feedback
- [x] Transaction hash link after successful payment
- [x] Screenshots added after running with Freighter

## Notes

This app uses the Stellar Testnet only. Do not use mainnet funds with this project.
