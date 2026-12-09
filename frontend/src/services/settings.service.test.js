import test from "node:test";
import assert from "node:assert/strict";
import axiosClient from "../api/axios.js";
import { settingsService } from "./settings.service.js";

test("settingsService.getSettings calls the public settings endpoint", async () => {
  const originalGet = axiosClient.get;
  let requestedUrl = null;

  axiosClient.get = async (url) => {
    requestedUrl = url;
    return {
      data: {
        success: true,
        data: { site_name: "MediUTE", hotline: "1900 1234" },
      },
    };
  };

  try {
    const result = await settingsService.getSettings();
    assert.equal(requestedUrl, "/settings");
    assert.equal(result.site_name, "MediUTE");
  } finally {
    axiosClient.get = originalGet;
  }
});

test("settingsService.updateSettings sends the payload to the admin endpoint", async () => {
  const originalPut = axiosClient.put;
  let requested = null;

  axiosClient.put = async (url, payload) => {
    requested = { url, payload };
    return {
      data: {
        success: true,
        data: { site_name: "MediUTE mới", hotline: "1900 5678" },
      },
    };
  };

  try {
    const result = await settingsService.updateSettings({
      site_name: "MediUTE mới",
      hotline: "1900 5678",
    });
    assert.equal(requested.url, "/settings");
    assert.equal(requested.payload.site_name, "MediUTE mới");
    assert.equal(result.hotline, "1900 5678");
  } finally {
    axiosClient.put = originalPut;
  }
});
