import test from "node:test";
import assert from "node:assert/strict";
import axiosClient from "../api/axios.js";
import {
  prescriptionService,
  PRESCRIPTION_STATUS_LABEL,
} from "./prescription.service.js";

test("prescription status labels cover DRAFT, ISSUED and VOIDED", () => {
  assert.equal(PRESCRIPTION_STATUS_LABEL.DRAFT, "Đang soạn");
  assert.equal(PRESCRIPTION_STATUS_LABEL.ISSUED, "Đã phát hành");
  assert.equal(PRESCRIPTION_STATUS_LABEL.VOIDED, "Đã hủy");
});

test("prescriptionService.issue posts to the issue endpoint", async () => {
  const originalPost = axiosClient.post;
  let url = null;
  axiosClient.post = async (requestedUrl) => {
    url = requestedUrl;
    return {
      data: {
        success: true,
        data: { id: 5, status: "ISSUED", version_number: 1 },
      },
    };
  };
  try {
    const result = await prescriptionService.issue(5);
    assert.equal(url, "/prescriptions/5/issue");
    assert.equal(result.status, "ISSUED");
  } finally {
    axiosClient.post = originalPost;
  }
});

test("prescriptionService.voidPrescription posts the reason", async () => {
  const originalPost = axiosClient.post;
  let request = null;
  axiosClient.post = async (url, payload) => {
    request = { url, payload };
    return {
      data: {
        success: true,
        data: { id: 5, status: "VOIDED", void_reason: "Sai liều" },
      },
    };
  };
  try {
    const result = await prescriptionService.voidPrescription(5, "Sai liều");
    assert.equal(request.url, "/prescriptions/5/void");
    assert.deepEqual(request.payload, { reason: "Sai liều" });
    assert.equal(result.status, "VOIDED");
  } finally {
    axiosClient.post = originalPost;
  }
});

test("prescriptionService.createVersion posts the reason and returns DRAFT", async () => {
  const originalPost = axiosClient.post;
  let request = null;
  axiosClient.post = async (url, payload) => {
    request = { url, payload };
    return {
      data: {
        success: true,
        data: {
          id: 6,
          status: "DRAFT",
          version_number: 2,
          previous_prescription_id: 5,
        },
      },
    };
  };
  try {
    const result = await prescriptionService.createVersion(5, { reason: "Đổi liều" });
    assert.equal(request.url, "/prescriptions/5/versions");
    assert.deepEqual(request.payload, { reason: "Đổi liều" });
    assert.equal(result.version_number, 2);
  } finally {
    axiosClient.post = originalPost;
  }
});

test("prescriptionService.getVersions maps the version list", async () => {
  const originalGet = axiosClient.get;
  let url = null;
  axiosClient.get = async (requestedUrl) => {
    url = requestedUrl;
    return {
      data: {
        success: true,
        data: [
          { id: 5, status: "ISSUED", version_number: 1, items: [] },
          { id: 6, status: "DRAFT", version_number: 2, items: [] },
        ],
      },
    };
  };
  try {
    const result = await prescriptionService.getVersions(5);
    assert.equal(url, "/prescriptions/5/versions");
    assert.equal(result.length, 2);
    assert.equal(result[1].status, "DRAFT");
  } finally {
    axiosClient.get = originalGet;
  }
});

test("prescriptionService.reissue maps both voided and replacement", async () => {
  const originalPost = axiosClient.post;
  let request = null;
  axiosClient.post = async (url, payload) => {
    request = { url, payload };
    return {
      data: {
        success: true,
        data: {
          voided: { id: 5, status: "VOIDED" },
          replacement: { id: 6, status: "DRAFT", version_number: 2 },
        },
      },
    };
  };
  try {
    const result = await prescriptionService.reissue(5, "Đổi thuốc");
    assert.equal(request.url, "/prescriptions/5/reissue");
    assert.deepEqual(request.payload, { reason: "Đổi thuốc" });
    assert.equal(result.voided.status, "VOIDED");
    assert.equal(result.replacement.status, "DRAFT");
  } finally {
    axiosClient.post = originalPost;
  }
});
