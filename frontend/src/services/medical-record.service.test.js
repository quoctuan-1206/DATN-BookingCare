import test from "node:test";
import assert from "node:assert/strict";
import axiosClient from "../api/axios.js";
import { medicalRecordService } from "./medical-record.service.js";

test("medicalRecordService.finalize posts to the finalize endpoint", async () => {
  const originalPost = axiosClient.post;
  let requestedUrl = null;

  axiosClient.post = async (url) => {
    requestedUrl = url;
    return {
      data: {
        success: true,
        data: { id: 10, status: "FINALIZED", diagnosis: "Cúm" },
      },
    };
  };

  try {
    const result = await medicalRecordService.finalize(10);
    assert.equal(requestedUrl, "/medical-records/10/finalize");
    assert.equal(result.status, "FINALIZED");
    assert.equal(result.diagnosis, "Cúm");
  } finally {
    axiosClient.post = originalPost;
  }
});

test("medicalRecordService.updateFollowUp patches the dedicated endpoint", async () => {
  const originalPatch = axiosClient.patch;
  let requested = null;

  axiosClient.patch = async (url, payload) => {
    requested = { url, payload };
    return {
      data: {
        success: true,
        data: {
          id: 10,
          status: "FINALIZED",
          follow_up_date: "2027-01-10",
          follow_up_date_display: "10/01/2027",
        },
      },
    };
  };

  try {
    const result = await medicalRecordService.updateFollowUp(10, "2027-01-10");
    assert.equal(requested.url, "/medical-records/10/follow-up");
    assert.deepEqual(requested.payload, { follow_up_date: "2027-01-10" });
    assert.equal(result.follow_up_date, "2027-01-10");
  } finally {
    axiosClient.patch = originalPatch;
  }
});

test("medicalRecordService.getAddenda returns the addendum array", async () => {
  const originalGet = axiosClient.get;
  let requestedUrl = null;

  axiosClient.get = async (url) => {
    requestedUrl = url;
    return {
      data: {
        success: true,
        data: [{ id: 1, content: "Bổ sung", reason: "Lý do" }],
      },
    };
  };

  try {
    const result = await medicalRecordService.getAddenda(10);
    assert.equal(requestedUrl, "/medical-records/10/addenda");
    assert.equal(result.length, 1);
    assert.equal(result[0].content, "Bổ sung");
  } finally {
    axiosClient.get = originalGet;
  }
});

test("medicalRecordService.createAddendum posts content and reason", async () => {
  const originalPost = axiosClient.post;
  let requested = null;

  axiosClient.post = async (url, payload) => {
    requested = { url, payload };
    return {
      data: {
        success: true,
        data: { id: 1, ...payload, created_by_name: "Bác sĩ A" },
      },
    };
  };

  try {
    const result = await medicalRecordService.createAddendum(10, {
      content: "Bổ sung",
      reason: "Lý do",
    });
    assert.equal(requested.url, "/medical-records/10/addenda");
    assert.deepEqual(requested.payload, { content: "Bổ sung", reason: "Lý do" });
    assert.equal(result.created_by_name, "Bác sĩ A");
  } finally {
    axiosClient.post = originalPost;
  }
});
