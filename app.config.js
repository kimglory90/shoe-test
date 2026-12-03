// app.json 을 그대로 쓰되, 웹 빌드 시 BASE_URL(예: /shoe-wear) 하위 경로로 배포할 수 있게 한다.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.BASE_URL ? { baseUrl: process.env.BASE_URL.replace(/\/$/, '') } : {}),
  },
});
