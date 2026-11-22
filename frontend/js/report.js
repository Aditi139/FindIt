// FindIt - Report Item (Lost / Found) Handler with Image Upload Preview

document.addEventListener('DOMContentLoaded', () => {
    const user = API.getUser();
    if (!user) {
        window.location.href = 'login.html';
        return;
    }

    setupImagePreview();

    const reportForm = document.getElementById('reportForm');
    if (reportForm) {
        reportForm.addEventListener('submit', handleReportSubmit);
    }
});

function setupImagePreview() {
    const imageInput = document.getElementById('itemImage');
    const previewWrapper = document.getElementById('imagePreviewWrapper');
    const previewImg = document.getElementById('imagePreviewImg');
    const previewName = document.getElementById('imagePreviewName');
    const removeBtn = document.getElementById('removeImageBtn');
    const alertBox = document.getElementById('reportAlert');

    if (!imageInput || !previewWrapper || !previewImg) return;

    const clearPreview = () => {
        imageInput.value = '';
        previewImg.removeAttribute('src');
        if (previewName) previewName.textContent = '';
        previewWrapper.style.display = 'none';
    };

    imageInput.addEventListener('change', () => {
        if (alertBox) alertBox.style.display = 'none';
        const file = imageInput.files && imageInput.files[0];
        if (!file) {
            clearPreview();
            return;
        }

        const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            clearPreview();
            if (alertBox) {
                alertBox.className = 'alert alert-danger';
                alertBox.textContent = 'Only JPG, PNG, and WebP image files are permitted.';
                alertBox.style.display = 'block';
            }
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            clearPreview();
            if (alertBox) {
                alertBox.className = 'alert alert-danger';
                alertBox.textContent = 'Selected image exceeds the 5 MB limit.';
                alertBox.style.display = 'block';
            }
            return;
        }

        const reader = new FileReader();
        reader.onload = (ev) => {
            previewImg.src = ev.target.result;
            if (previewName) {
                const sizeKb = Math.round(file.size / 1024);
                previewName.textContent = `${file.name} (${sizeKb} KB)`;
            }
            previewWrapper.style.display = 'flex';
        };
        reader.readAsDataURL(file);
    });

    if (removeBtn) {
        removeBtn.addEventListener('click', clearPreview);
    }
}

async function handleReportSubmit(e) {
    e.preventDefault();

    const alertBox = document.getElementById('reportAlert');
    const submitBtn = document.getElementById('submitBtn');
    const originalBtnText = submitBtn ? submitBtn.textContent : 'Publish Report';
    if (alertBox) alertBox.style.display = 'none';

    const formData = new FormData();
    formData.append('title', document.getElementById('itemTitle').value.trim());
    formData.append('type', document.getElementById('itemType').value);
    formData.append('category', document.getElementById('itemCategory').value);
    formData.append('color', document.getElementById('itemColor').value.trim());
    formData.append('location', document.getElementById('itemLocation').value.trim());
    formData.append('date_lost_or_found', document.getElementById('itemDate').value);
    formData.append('description', document.getElementById('itemDescription').value.trim());

    const imageInput = document.getElementById('itemImage');
    if (imageInput && imageInput.files.length > 0) {
        formData.append('image', imageInput.files[0]);
    }

    try {
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting report...';
        }

        const res = await API.postForm('/items', formData);

        if (alertBox) {
            alertBox.className = 'alert alert-success';
            alertBox.textContent = res.exactMatchesCount > 0
                ? `${res.message} ${res.matchMessage}`
                : (res.message || 'Item reported successfully!');
            alertBox.style.display = 'block';
        }

        setTimeout(() => {
            window.location.href = `item-details.html?id=${res.itemId}`;
        }, 1000);
    } catch (err) {
        if (alertBox) {
            alertBox.className = 'alert alert-danger';
            alertBox.textContent = err.message || 'Failed to submit report.';
            alertBox.style.display = 'block';
        }
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalBtnText;
        }
    }
}
