export const ICON_LIBRARY = [
    { id: "facebook", label: "Facebook", domain: "facebook.com" },
    { id: "twitter", label: "Twitter / X", domain: "twitter.com" },
    { id: "instagram", label: "Instagram", domain: "instagram.com" },
    { id: "google", label: "Google", domain: "google.com" },
    { id: "gmail", label: "Gmail", domain: "mail.google.com" },
    { id: "microsoft", label: "Microsoft", domain: "microsoft.com" },
    { id: "github", label: "GitHub", domain: "github.com" },
    { id: "gitlab", label: "GitLab", domain: "gitlab.com" },
    { id: "notion", label: "Notion", domain: "notion.so" },
    { id: "slack", label: "Slack", domain: "slack.com" },
    { id: "discord", label: "Discord", domain: "discord.com" },
    { id: "whatsapp", label: "WhatsApp", domain: "whatsapp.com" },
    { id: "telegram", label: "Telegram", domain: "telegram.org" },
    { id: "spotify", label: "Spotify", domain: "spotify.com" },
    { id: "netflix", label: "Netflix", domain: "netflix.com" },
    { id: "amazon", label: "Amazon", domain: "amazon.com" },
    { id: "apple", label: "Apple", domain: "apple.com" },
    { id: "dropbox", label: "Dropbox", domain: "dropbox.com" },
    { id: "paypal", label: "PayPal", domain: "paypal.com" },
    { id: "binance", label: "Binance", domain: "binance.com" }
];

export function getIconUrlForDomain(domain) {
    return `https://logo.clearbit.com/${domain}`;
}

export function getIconFromLibraryId(id) {
    return ICON_LIBRARY.find((icon) => icon.id === id);
}

