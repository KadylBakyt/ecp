// Use new NCALayerClient class for all NCALayer operations
let ncalayer = null;
let selectedCertificate = null;


// Tab switching
document.getElementById('operationTabs').addEventListener('click', function(e) {
    if (e.target.classList.contains('nav-link')) {
        document.querySelectorAll('.nav-link').forEach(btn => btn.classList.remove('active'));
        e.target.classList.add('active');
        document.querySelectorAll('.tab-pane').forEach(tab => tab.classList.remove('active'));
        const target = e.target.getAttribute('data-bs-target');
        document.querySelector(target).classList.add('active');
    }
});

// Modal helpers
const loadingModal = document.getElementById('loadingModal');
const loadingText = document.getElementById('loadingText');
function showLoading(text = 'Выполняется операция...') {
    document.querySelector('.ncalayer-loader b').textContent = text;
    document.querySelector('.ncalayer-loader').style.display = 'flex';
}
function hideLoading() {
    document.querySelector('.ncalayer-loader').style.display = 'none';
}

// NCALayer connection
const ncalayerLoader = document.querySelector('.ncalayer-loader');
const connectionStatus = document.getElementById('connectionStatus');
const connectBtn = document.getElementById('connectBtn');
const loadCertificatesBtn = document.getElementById('loadCertificatesBtn');
const certificateSelect = document.getElementById('certificateSelect');
const cmsSignBtn = document.getElementById('cmsSignBtn');
const xmlSignBtn = document.getElementById('xmlSignBtn');
const saveCmsSignature = document.getElementById('saveCmsSignature');
const copyCmsSignature = document.getElementById('copyCmsSignature');
const saveXmlSignature = document.getElementById('saveXmlSignature');
const copyXmlSignature = document.getElementById('copyXmlSignature');
const cmsFileInput = document.getElementById('cmsFileInput');
const cmsDataInput = document.getElementById('cmsDataInput');
const verifyDocBtn = document.getElementById('verifyDocBtn');
const verifySignatureDocFile = document.getElementById('verifySignatureDocFile');
const verifyDocInput = document.getElementById('verifyDocInput');
const extractedFileDiv = document.getElementById('extractedFile');
const verificationDocResultDiv = document.getElementById('verificationDocResult');
const extractedFileDownloadLink = document.getElementById('extractedFileDownloadLink');
const verifySignatureBase64 = document.getElementById('verifySignatureBase64');

// File extraction info and verification
verifyDocBtn.addEventListener('click', async () => {
    showLoading('Проверка документа...');

    cms = verifyDocInput.value.trim();

    const sendJson = {
        cms: cms,
        data: 'dGVzdA==' // 'test' in base64 for testing
    };

    verificationDocResultDiv.textContent = 'Нужен ЭЦП сервер для извлечения данных из CMS подписи.';
    verificationDocResultDiv.className = 'verification-result failure';

    hideLoading();
});

function base64ToBlob(base64) {
    // Decode the Base64 string to binary string
    const binaryString = atob(base64);
    const length = binaryString.length;
    const uint8Array = new Uint8Array(length);

    // Convert binary string to a byte array
    for (let i = 0; i < length; i++) {
    uint8Array[i] = binaryString.charCodeAt(i);
    }

    return new Blob([uint8Array]);
}

// Function to convert Base64 to a File object
function base64ToFile(base64, filename) {
    const arr = base64.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);

    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }

    return new File([u8arr], filename, { type: mime });
    }

// convert .cms file to base64 and set to verifyDocInput
verifySignatureDocFile.addEventListener('change', function(event) {
    const file = event.target.files[0];

    // validate file extension instead of MIME type for better compatibility
    const validExtensions = ['.cms', '.p7s', '.sig'];
    const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
    
    if (file && validExtensions.includes(fileExtension)) {
        const reader = new FileReader();
        reader.onload = function(e) {
            verifyDocInput.value = e.target.result;

            // Extract file info for display
            extractedFileDiv.innerHTML = `
                <b>Имя файла:</b> ${file.name}<br>
                <b>Размер:</b> ${(file.size / 1024).toFixed(2)} KB<br>
                <b>Тип:</b> ${fileExtension.toUpperCase()}<br>
                <b>Формат:</b> Base64
            `;
        };
        reader.readAsBinaryString(file);
    } else {
        alert('Неверный тип файла. Пожалуйста, выберите файл подписи в формате .cms, .p7s или .sig');
        event.target.value = ''; // Clear the input
    }
});

// Handle file selection
cmsFileInput.addEventListener('change', function(event) {
    const file = event.target.files[0];
    if (file) {
        // Check file size (limit to 5MB)
        const maxSize = 5 * 1024 * 1024; // 5MB in bytes
        if (file.size > maxSize) {
            alert('Файл слишком большой. Максимальный размер: 5MB');
            event.target.value = ''; // Clear the input
            return;
        }
        
        const reader = new FileReader();
        reader.onload = function(e) {
            // Convert to base64
            const base64String = btoa(e.target.result);
            cmsDataInput.value = base64String;
            console.log('File loaded and converted to base64: ' + base64String);
        };
        reader.readAsBinaryString(file);
    }
});


// Copy CMS Signature
copyCmsSignature.addEventListener('click', () => {
    const outputElem = document.getElementById('cmsSignatureOutput');
    if (!outputElem || !outputElem.value) {
        alert('Нет данных для копирования.');
        return;
    }
    outputElem.select();
    document.execCommand('copy');
    alert('Подпись скопирована в буфер обмена.');
});

saveCmsSignature.addEventListener('click', () => {
    console.log('Save CMS Signature clicked');
    const outputElem = document.getElementById('cmsSignatureOutput');

    console.log(outputElem);
    if (!outputElem || !outputElem.value) {
        alert('Нет данных для сохранения подписи.');
        return;
    }
    const cmsCert = outputElem.value.replace(/\s+/g, '');
    const blob = new Blob([cmsCert], { type: 'application/pkcs12' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'signature.cms';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
});

function updateConnectionStatus(connected) {
    if (connected) {
        connectionStatus.innerHTML = 'Подключение к NCALayer установлено.';
        connectionStatus.className = 'alert alert-success';
        [loadCertificatesBtn, certificateSelect, cmsSignBtn, xmlSignBtn].forEach(el => el.disabled = false);
        connectBtn.disabled = true;
        document.querySelector('.operation-block').style.display = 'block';
    } else {
        connectionStatus.innerHTML = 'Нет подключения к NCALayer. Пожалуйста, убедитесь, что NCALayer запущен.';
        connectionStatus.className = 'alert alert-danger';
        [loadCertificatesBtn, certificateSelect, cmsSignBtn, xmlSignBtn].forEach(el => el.disabled = true);
        connectBtn.disabled = false;
        document.querySelector('.operation-block').style.display = 'none';
    }
}

async function connectNCALayer() {
    try {
        ncalayer = new NCALayerClient();
        await ncalayer.connect();
        updateConnectionStatus(true);
    } catch (e) {
        updateConnectionStatus(false);
    }
}

connectBtn.addEventListener('click', connectNCALayer);

// Load certificates using new NCALayerClient methods
loadCertificatesBtn.addEventListener('click', async () => {
    showLoading('Загрузка сертификатов...');
    try {
        const storages = await ncalayer.getActiveTokens();
        // For demo, use PKCS12 only
        const certInfo = await ncalayer.getKeyInfo(NCALayerClient.fileStorageType);
        console.log(certInfo);
        selectedCertificate = certInfo;
        certificateSelect.innerHTML = '';
        displayCertificateInfo(certInfo);
    } catch (e) {
        alert('Ошибка загрузки сертификата: ' + e.message);
    }
    hideLoading();
});

function displayCertificateInfo(cert) {
    const infoDiv = document.getElementById('certificateInfo');
    if (!cert) {
        infoDiv.textContent = '';
        return;
    }

    infoDiv.innerHTML = `
        <b>Владелец (CN):</b> ${cert.subjectCn || ''}<br>
        <b>Организация (Issuer CN):</b> ${cert.issuerCn || ''}<br>
        <b>Серийный номер:</b> ${cert.serialNumber || ''}<br>
        <b>Действителен с:</b> ${cert.certNotBefore ? new Date(Number(cert.certNotBefore)).toLocaleString() : ''}<br>
        <b>Действителен до:</b> ${cert.certNotAfter ? new Date(Number(cert.certNotAfter)).toLocaleString() : ''}<br>
        <b>Алгоритм:</b> ${cert.algorithm || ''}<br>
        <b>DN владельца:</b> ${cert.subjectDn || ''}<br>
        <b>DN издателя:</b> ${cert.issuerDn || ''}<br>
        <b>PEM:</b><br>
        <textarea readonly style="width:100%;height:120px">${cert.pem || ''}</textarea>
    `;

    console.log(cert);
}

certificateSelect.addEventListener('change', function() {
    // Only one cert for demo
    displayCertificateInfo(selectedCertificate);
});

// CMS Signing
cmsSignBtn.addEventListener('click', async () => {
    showLoading('Подписание CMS...');
    
    const data = document.getElementById('cmsDataInput').value;
    if (!data) {
        alert('Пожалуйста, введите данные для подписи.');
        hideLoading();
        return;
    }

    // send sign request to NCANode api: http://localhost:14579/cms/sign
    //await requestSign(data, $('#cmsSignatureOutput'), 'cms');

    try {
        const detached = document.getElementById('cmsDetachedSignature').checked;
        const params = detached ? NCALayerClient.basicsCMSParamsDetached : NCALayerClient.basicsCMSParamsAttached;
        const signature = await ncalayer.basicsSignCMS(
            [NCALayerClient.fileStorageType],
            data,
            params,
            NCALayerClient.basicsSignerSignAny,
            'ru'
        );

        
        console.log(ncalayer);
        console.log(signature);
        document.getElementById('cmsSignatureOutput').value = signature;
        //await requestSign (data, document.getElementById('cmsSignatureOutput'), 'cms');
    } catch (e) {
        alert('Ошибка подписи: ' + e.message);
    }
    hideLoading();
});

async function requestSign (data, outputElement, type) {
    try {
        const detached = document.getElementById('cmsDetachedSignature').checked;
        let url = '';
        let body = {};
        if (type === 'cms') {
            url = 'http://localhost:14579/cms/sign';
            body = {
                storageType: NCALayerClient.fileStorageType,
                data: btoa(unescape(encodeURIComponent(data))),
                params: detached ? NCALayerClient.basicsCMSParamsDetached : NCALayerClient.basicsCMSParamsAttached,
                lang: 'ru'
            };
        } else if (type === 'xml') {
            url = 'http://localhost:14579/xml/sign';
            body = {
                storageType: NCALayerClient.fileStorageType,
                xml: data,
                params: NCALayerClient.basicsXMLParams,
                lang: 'ru'
            };
        } else {
            throw new Error('Unsupported sign type');
        }

        console.log(SON.stringify(body));
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            throw new Error('Ошибка сети при запросе подписи');
        }

        const result = await response.json();
        if (result.error) {
            throw new Error(result.error.message || 'Ошибка при подписи');
        }

        outputElement.value = result.signature || result.signedXml || '';
    } catch (e) {
        alert('Ошибка подписи: ' + e.message);
    }
}

function normalizeDataToSign(data) {
    if (typeof data === 'string') {
        return data;
    }

    if (Array.isArray(data)) {
        return data.map((i) => ((typeof i === 'string') ? i : arrayBufferToB64(i)));
    }

    return arrayBufferToB64(data);
}

// XML Signing
xmlSignBtn.addEventListener('click', async () => {
    showLoading('Подписание XML...');
    try {
        const xml = document.getElementById('xmlDataInput').value;
        const signature = await ncalayer.basicsSignXML(
            [NCALayerClient.fileStorageType],
            xml,
            NCALayerClient.basicsXMLParams,
            NCALayerClient.basicsSignerSignAny,
            'ru'
        );
        document.getElementById('xmlSignatureOutput').value = signature;
    } catch (e) {
        alert('Ошибка подписи: ' + e.message);
    }
    hideLoading();
});

// Verification (stub, as NCALayerClient does not provide direct verify method in this code)
document.getElementById('verifyBtn').addEventListener('click', () => {
    const type = document.querySelector('input[name="verifyType"]:checked').value;
    const signature = document.getElementById('verifySignatureInput').value;
    const originalData = document.getElementById('verifyOriginalData').value;
    const resultDiv = document.getElementById('verificationResult');

    if (!signature) {
        alert('Пожалуйста, вставьте подпись для верификации.');
        return;
    }

    // For demo, just a stub verification
    if (type === 'cms') {

            /*

                API Request Example:
                POST http://localhost:14579/cms/verify
                {
                    "revocationCheck": [
                        "OCSP"
                    ],
                    "cms": "",
                    "data": "dGVzdA=="
                }
            */

        resultDiv.textContent = 'Нужен ЭЦП сервер для верификации CMS подписи.';
        resultDiv.className = 'verification-result failure';
    } else if (type === 'xml') {
        resultDiv.textContent = 'Нужен ЭЦП сервер для верификации XML подписи.';
        resultDiv.className = 'verification-result failure';
    }
});

// Helper function to convert base64 to Blob
function b64toBlob(b64Data, contentType = '', sliceSize = 512) {
    const byteCharacters = atob(b64Data);
    const byteArrays = [];

    for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
        const slice = byteCharacters.slice(offset, offset + sliceSize);
        const byteNumbers = new Array(slice.length);
        for (let i = 0; i < slice.length; i++) {
            byteNumbers[i] = slice.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        byteArrays.push(byteArray);
    }

    const blob = new Blob(byteArrays, {type: contentType});
    return blob;
}

// Initial connection
connectNCALayer();


const ncaLayerWebSocket = new WebSocket('wss://127.0.0.1:13579/');

// Reconnection dialog
ncaLayerWebSocket.onclose = function (event) {
    if (event.wasClean) {
        updateConnectionStatus(false);
    } else {
        updateConnectionStatus(false);
        openDialog();
    }
    console.log('Code: ' + event.code + ' Reason: ' + event.reason);
    updateConnectionStatus(false);
};