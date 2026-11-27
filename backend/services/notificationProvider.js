class NotificationProviderUnavailableError extends Error {
  constructor() {
    super("Notification provider is not configured.");
    this.code = "NOTIFICATION_PROVIDER_UNAVAILABLE";
  }
}

let provider = {
  async send() {
    throw new NotificationProviderUnavailableError();
  },
};

function setNotificationProvider(nextProvider) {
  if (!nextProvider || typeof nextProvider.send !== "function") {
    throw new TypeError("Notification provider must implement send().");
  }
  provider = nextProvider;
}

function resetNotificationProvider() {
  provider = {
    async send() {
      throw new NotificationProviderUnavailableError();
    },
  };
}

function getNotificationProvider() {
  return provider;
}

module.exports = {
  NotificationProviderUnavailableError,
  getNotificationProvider,
  resetNotificationProvider,
  setNotificationProvider,
};
