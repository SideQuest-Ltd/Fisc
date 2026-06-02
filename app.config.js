module.exports = ({ config }) => {
    return {
        ...config,
        ios: {
            ...config.ios,
            // If the EAS build has GOOGLE_SERVICES_PLIST set, use its path.
            // Otherwise, fall back to the local plist file.
            googleServicesFile: process.env.GOOGLE_SERVICES_PLIST || "./GoogleService-Info.plist",
        },
    };
};
