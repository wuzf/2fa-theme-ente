export const theme = {
  themeApiVersion: 2,
  kind: "app",
  sdkApiVersion: 1,
  id: "ente-for-2fa",
  name: "Ente 风格",
  version: "1.0.0",
  minHostVersion: "1.13.1",
  author: "2FA Theme Contributors",
  description:
    "An Ente Auth-inspired authenticator: a menu, centred title, filter and search icons, tag chips, and flat code cards with a countdown line along the top, the next code bottom right and a round scan button.",
  entry: "src/theme.js",
  preview: "preview.webp",
  styles: [
    "src/styles/tokens.css",
    "src/styles/components.css",
    "src/styles/application.css",
    "src/styles/ente-auth.css",
  ],
  capabilities: ["accounts", "host-flows", "preferences"],
  settings: [
    {
      key: "density",
      type: "select",
      label: "信息密度 / Density",
      default: "comfortable",
      options: [
        { value: "comfortable", label: "舒适 / Comfortable" },
        { value: "compact", label: "紧凑 / Compact" },
      ],
    },
    {
      key: "showNextCode",
      type: "boolean",
      label: "显示下一个验证码 / Show next code",
      default: true,
    },
  ],
};
