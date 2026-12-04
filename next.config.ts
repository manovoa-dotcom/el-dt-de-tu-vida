import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/cards/dt-argentinos/:file.pdf",
        headers: [
          {
            key: "Content-Disposition",
            value: 'attachment; filename=":file.pdf"',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
