import toast from "react-hot-toast";

const providers = [
    { id: "google", label: "Google" },
    { id: "facebook", label: "Facebook" },
    { id: "x", label: "X" },
];

function SocialLogin() {
    const handleProvider = (label) => {
        toast(`${label}: tính năng đăng nhập đang được phát triển.`);
    };

    return (
        <div className="social-login">
            {providers.map((provider) => (
                <button
                    key={provider.id}
                    type="button"
                    className={`social-btn ${provider.id}`}
                    aria-label={`Đăng nhập bằng ${provider.label} (sắp ra mắt)`}
                    onClick={() => handleProvider(provider.label)}
                >
                    {provider.label}
                </button>
            ))}
        </div>
    );
}

export default SocialLogin;
