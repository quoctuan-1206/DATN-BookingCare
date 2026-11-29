import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormSection from "../../components/admin/forms/FormSection";
import FormField from "../../components/admin/forms/FormField";
import FormActions from "../../components/admin/forms/FormActions";
import FormErrorSummary from "../../components/admin/forms/FormErrorSummary";
import ImageUploadField from "../../components/admin/ImageUploadField";
import {
  clearFieldError,
  focusErrorSummary,
  isBlank,
} from "../../components/admin/forms/form-utils";
import articleService from "../../services/article.service";
import { getApiErrorMessage } from "../../api/axios";

const emptyForm = {
  title: "",
  description: "",
  image: "",
  article_type: "NEWS",
  reference_id: "",
  content: "",
};

function ArticleCreate() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState(emptyForm);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    clearFieldError(setErrors, name);
  };

  const buildPayload = (isPublished) => {
    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim() || undefined,
      image: formData.image.trim() || undefined,
      article_type: formData.article_type,
      content: formData.content,
      is_published: isPublished,
    };

    if (formData.reference_id) {
      payload.reference_id = Number(formData.reference_id);
    }

    return payload;
  };

  const validate = () => {
    const nextErrors = {};

    if (isBlank(formData.title)) {
      nextErrors.title = "Vui lòng nhập tiêu đề bài viết.";
    }

    if (
      formData.article_type !== "NEWS" &&
      formData.reference_id &&
      Number(formData.reference_id) < 1
    ) {
      nextErrors.reference_id = "ID tham chiếu phải là số nguyên dương.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      focusErrorSummary();
      return false;
    }

    return true;
  };

  const handleSubmit = async (event, isPublished) => {
    event.preventDefault();
    if (loading || !validate()) return;

    setLoading(true);
    try {
      await articleService.createArticle(buildPayload(isPublished));
      toast.success(
        isPublished ? "Đăng bài viết thành công" : "Đã lưu nháp",
      );
      navigate("/admin/articles");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không tạo được bài viết"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminLayout title="Viết bài mới">
      <FormPage
        eyebrow="Tạo mới"
        title="Viết bài mới"
        description="Soạn nội dung, chọn ảnh đại diện và xuất bản bài viết lên hệ thống."
        backTo="/admin/articles"
      >
        <form
          className="af-form"
          onSubmit={(event) => handleSubmit(event, true)}
          noValidate
        >
          <FormErrorSummary errors={errors} />

          <div className="af-editor-layout">
            <div className="af-editor-main">
              <FormSection
                title="Nội dung bài viết"
                description="Thông tin chính hiển thị trên trang bài viết."
                columns={1}
              >
                <FormField
                  id="title"
                  label="Tiêu đề"
                  required
                  error={errors.title}
                  hint="Tiêu đề ngắn gọn, mô tả đúng nội dung bài viết."
                >
                  <input
                    className="af-input"
                    name="title"
                    type="text"
                    placeholder="Nhập tiêu đề bài viết"
                    value={formData.title}
                    onChange={handleChange}
                  />
                </FormField>

                <FormField
                  id="description"
                  label="Mô tả ngắn"
                  hint="Hiển thị bên dưới tiêu đề trong danh sách bài viết."
                >
                  <textarea
                    className="af-textarea"
                    name="description"
                    rows={3}
                    placeholder="Tóm tắt ngắn nội dung bài viết..."
                    value={formData.description}
                    onChange={handleChange}
                  />
                </FormField>

                <FormField
                  id="content"
                  label="Nội dung"
                  hint="Có thể dán nội dung đã soạn sẵn. Bài viết chưa xuất bản sẽ được lưu ở trạng thái nháp."
                >
                  <textarea
                    className="af-textarea af-textarea--editor"
                    name="content"
                    placeholder="Nhập nội dung bài viết..."
                    value={formData.content}
                    onChange={handleChange}
                  />
                </FormField>
              </FormSection>
            </div>

            <aside className="af-editor-side">
              <FormSection title="Xuất bản" columns={1}>
                <FormField id="article_type" label="Loại bài viết">
                  <select
                    className="af-select"
                    name="article_type"
                    value={formData.article_type}
                    onChange={handleChange}
                  >
                    <option value="NEWS">Tin tức</option>
                    <option value="SPECIALTY">Chuyên khoa</option>
                    <option value="CLINIC">Phòng khám</option>
                    <option value="DOCTOR">Bác sĩ</option>
                  </select>
                </FormField>

                {formData.article_type !== "NEWS" && (
                  <FormField
                    id="reference_id"
                    label={`ID tham chiếu (${formData.article_type.toLowerCase()})`}
                    error={errors.reference_id}
                    hint="ID của chuyên khoa, phòng khám hoặc bác sĩ liên quan."
                  >
                    <input
                      className="af-input"
                      name="reference_id"
                      type="number"
                      min={1}
                      placeholder="Ví dụ: 1"
                      value={formData.reference_id}
                      onChange={handleChange}
                    />
                  </FormField>
                )}

                <ImageUploadField
                  label="Ảnh đại diện"
                  inputId="image"
                  aspect={16 / 9}
                  value={formData.image}
                  onChange={(url) =>
                    setFormData((previous) => ({ ...previous, image: url }))
                  }
                />

                <p className="af-hint">
                  Bài viết mới sẽ ở trạng thái nháp cho đến khi bạn bấm “Đăng
                  bài”.
                </p>
              </FormSection>
            </aside>
          </div>

          <FormActions
            cancelTo="/admin/articles"
            submitLabel="Đăng bài"
            loading={loading}
            loadingLabel="Đang đăng bài..."
            extra={
              <button
                type="button"
                className="af-btn af-btn--subtle"
                disabled={loading}
                onClick={(event) => handleSubmit(event, false)}
              >
                Lưu nháp
              </button>
            }
          />
        </form>
      </FormPage>
    </AdminLayout>
  );
}

export default ArticleCreate;
