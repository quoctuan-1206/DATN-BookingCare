import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import AdminLayout from "../../components/admin/layout/AdminLayout";
import FormPage from "../../components/admin/forms/FormPage";
import FormSection from "../../components/admin/forms/FormSection";
import FormField from "../../components/admin/forms/FormField";
import FormActions from "../../components/admin/forms/FormActions";
import FormErrorSummary from "../../components/admin/forms/FormErrorSummary";
import FormLoading from "../../components/admin/forms/FormLoading";
import ImageUploadField from "../../components/admin/ImageUploadField";
import {
  clearFieldError,
  focusErrorSummary,
  isBlank,
} from "../../components/admin/forms/form-utils";
import articleService from "../../services/article.service";
import { getApiErrorMessage } from "../../api/axios";

function ArticleEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    image: "",
    article_type: "NEWS",
    reference_id: "",
    content: "",
    is_published: false,
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const article = await articleService.getArticleById(id);
        if (cancelled) return;

        setFormData({
          title: article.title || "",
          description: article.description || "",
          image: article.image || "",
          article_type: article.article_type || "NEWS",
          reference_id: article.reference_id || "",
          content: article.content || "",
          is_published: article.is_published === true,
        });
      } catch (error) {
        if (!cancelled) {
          toast.error(
            getApiErrorMessage(error, "Không tải được bài viết"),
          );
          navigate("/admin/articles");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    clearFieldError(setErrors, name);
  };

  const buildPayload = (isPublished) => ({
    title: formData.title.trim(),
    description: formData.description.trim() || null,
    image: formData.image.trim() || null,
    article_type: formData.article_type,
    content: formData.content,
    is_published: isPublished,
    reference_id:
      formData.article_type !== "NEWS" && formData.reference_id
        ? Number(formData.reference_id)
        : null,
  });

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
    if (saving || !validate()) return;

    setSaving(true);
    try {
      await articleService.updateArticle(id, buildPayload(isPublished));
      toast.success(
        isPublished ? "Đã cập nhật và đăng bài" : "Đã lưu nháp",
      );
      navigate("/admin/articles");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không cập nhật được bài viết"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Sửa bài viết">
      <FormPage
        eyebrow="Chỉnh sửa"
        title="Sửa bài viết"
        description="Cập nhật nội dung, ảnh đại diện và trạng thái xuất bản của bài viết."
        backTo="/admin/articles"
      >
        {loading ? (
          <FormLoading rows={6} />
        ) : (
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
                  >
                    <input
                      className="af-input"
                      name="title"
                      type="text"
                      value={formData.title}
                      onChange={handleChange}
                    />
                  </FormField>

                  <FormField id="description" label="Mô tả ngắn">
                    <textarea
                      className="af-textarea"
                      name="description"
                      rows={3}
                      value={formData.description}
                      onChange={handleChange}
                    />
                  </FormField>

                  <FormField id="content" label="Nội dung">
                    <textarea
                      className="af-textarea af-textarea--editor"
                      name="content"
                      value={formData.content}
                      onChange={handleChange}
                    />
                  </FormField>
                </FormSection>
              </div>

              <aside className="af-editor-side">
                <FormSection title="Xuất bản" columns={1}>
                  <div>
                    <span
                      className={`af-status ${
                        formData.is_published
                          ? "af-status--active"
                          : "af-status--inactive"
                      }`}
                    >
                      {formData.is_published
                        ? "Đang xuất bản"
                        : "Đang là bản nháp"}
                    </span>
                  </div>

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
                      label="ID tham chiếu"
                      error={errors.reference_id}
                    >
                      <input
                        className="af-input"
                        name="reference_id"
                        type="number"
                        min={1}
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
                </FormSection>
              </aside>
            </div>

            <FormActions
              cancelTo="/admin/articles"
              submitLabel="Cập nhật & đăng"
              loading={saving}
              loadingLabel="Đang cập nhật..."
              extra={
                <button
                  type="button"
                  className="af-btn af-btn--subtle"
                  disabled={saving}
                  onClick={(event) => handleSubmit(event, false)}
                >
                  Lưu nháp
                </button>
              }
            />
          </form>
        )}
      </FormPage>
    </AdminLayout>
  );
}

export default ArticleEdit;
