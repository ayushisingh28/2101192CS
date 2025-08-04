// QUICK FIX: Replace your existing code with this

// 1. First, create this HttpError class (add at the top of your file or in a utilities file)
class HttpError extends Error {
    constructor(message, statusCode, errorCode = null) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.name = 'HttpError';
    }
}

// 2. Replace your existing code block with this:
logger.rawAllInline("Getting Consent Pairs");
let consentPairs = await getConsentArtefacts(consentId);
logger.debug("consentPairs", consentPairs);
await customVersionValidator.checkVersionIfPartiallyEnabledV2_1_0(consentPairs?.fiuConsentArtefact?.fiTypes, eventBody.ver);

if (!(consentPairs.fiuConsentArtefact && consentPairs.fipConsentArtefacts && consentPairs.fipConsentArtefacts.length > 0)) {
    logger.error("Error in Consent Pairs - Invalid Consent ID:", consentId);
    // CHANGED: Throw HttpError with 400 status instead of generic Error
    throw new HttpError(
        'Invalid consent ID provided', 
        400, 
        APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_ConsentId.code
    );
} else {
    if(!isNotifierIdValidWithConsentId(consentPairs.fiuConsentArtefact, consentPairs.fipConsentArtefacts, consentId, eventBody.Notifier)){ 
        logger.error('Invalid notifier for consent ID or alternate FIP');
        // CHANGED: Throw HttpError with 400 status instead of generic Error
        throw new HttpError(
            'Invalid notifier ID or alternate FI configuration', 
            400, 
            APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_alternateFi.code
        );
    }
}

// 3. Add this error middleware to your Express app (if you don't have one already)
app.use((err, req, res, next) => {
    // Handle custom HTTP errors with specific status codes
    if (err.statusCode) {
        return res.status(err.statusCode).json({
            error: {
                message: err.message,
                code: err.errorCode || 'HTTP_ERROR',
                statusCode: err.statusCode
            }
        });
    }
    
    // Default to 500 for unhandled errors
    console.error('Unhandled error:', err);
    res.status(500).json({
        error: {
            message: 'Internal server error',
            code: 'INTERNAL_SERVER_ERROR',
            statusCode: 500
        }
    });
});

// 4. OPTIONAL: If getConsentArtefacts itself can fail for invalid consent IDs, 
//    wrap the entire block in try-catch:
try {
    logger.rawAllInline("Getting Consent Pairs");
    let consentPairs = await getConsentArtefacts(consentId);
    logger.debug("consentPairs", consentPairs);
    await customVersionValidator.checkVersionIfPartiallyEnabledV2_1_0(consentPairs?.fiuConsentArtefact?.fiTypes, eventBody.ver);

    if (!(consentPairs.fiuConsentArtefact && consentPairs.fipConsentArtefacts && consentPairs.fipConsentArtefacts.length > 0)) {
        logger.error("Error in Consent Pairs - Invalid Consent ID:", consentId);
        throw new HttpError(
            'Invalid consent ID provided', 
            400, 
            APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_ConsentId.code
        );
    } else {
        if(!isNotifierIdValidWithConsentId(consentPairs.fiuConsentArtefact, consentPairs.fipConsentArtefacts, consentId, eventBody.Notifier)){ 
            logger.error('Invalid notifier for consent ID or alternate FIP');
            throw new HttpError(
                'Invalid notifier ID or alternate FI configuration', 
                400, 
                APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_alternateFi.code
            );
        }
    }
} catch (error) {
    // If it's already an HttpError, re-throw it
    if (error.statusCode) {
        throw error;
    }
    
    // If getConsentArtefacts fails due to invalid consent ID, convert to 400
    if (error.message && (error.message.includes('consent') || error.message.includes('not found'))) {
        logger.error('Consent not found:', error.message);
        throw new HttpError(
            'Invalid consent ID provided', 
            400, 
            APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_ConsentId.code
        );
    }
    
    // For other errors, re-throw as-is (will be handled by error middleware)
    throw error;
}