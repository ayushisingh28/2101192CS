// SOLUTION: Fix for Invalid Consent ID Error Handling
// This demonstrates how to properly handle invalid consent IDs to return 400 status codes

// Option 1: Create a custom HTTP Error class
class HttpError extends Error {
    constructor(message, statusCode, errorCode = null) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.name = 'HttpError';
    }
}

// Option 2: Create specific error classes for different scenarios
class ValidationError extends Error {
    constructor(message, errorCode = null) {
        super(message);
        this.statusCode = 400;
        this.errorCode = errorCode;
        this.name = 'ValidationError';
    }
}

class ConsentNotFoundError extends ValidationError {
    constructor(consentId, errorCode = null) {
        super(`Invalid consent ID: ${consentId}`, errorCode);
        this.name = 'ConsentNotFoundError';
    }
}

class InvalidNotifierError extends ValidationError {
    constructor(message, errorCode = null) {
        super(message, errorCode);
        this.name = 'InvalidNotifierError';
    }
}

// FIXED VERSION OF YOUR CODE:
async function handleConsentRequest(consentId, eventBody) {
    try {
        logger.rawAllInline("Getting Consent Pairs");
        let consentPairs = await getConsentArtefacts(consentId);
        logger.debug("consentPairs", consentPairs);
        
        await customVersionValidator.checkVersionIfPartiallyEnabledV2_1_0(
            consentPairs?.fiuConsentArtefact?.fiTypes, 
            eventBody.ver
        );
        
        // Check if consent pairs are valid - throw 400 error for invalid consent ID
        if (!(consentPairs.fiuConsentArtefact && 
              consentPairs.fipConsentArtefacts && 
              consentPairs.fipConsentArtefacts.length > 0)) {
            
            logger.error("Error in Consent Pairs - Invalid Consent ID:", consentId);
            
            // SOLUTION 1: Using custom HttpError
            throw new HttpError(
                'Invalid consent ID provided', 
                400, 
                APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_ConsentId.code
            );
            
            // OR SOLUTION 2: Using specific ConsentNotFoundError
            // throw new ConsentNotFoundError(
            //     consentId, 
            //     APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_ConsentId.code
            // );
            
        } else {
            // Check notifier ID validity - throw 400 error for invalid notifier
            if (!isNotifierIdValidWithConsentId(
                consentPairs.fiuConsentArtefact, 
                consentPairs.fipConsentArtefacts, 
                consentId, 
                eventBody.Notifier
            )) {
                logger.error('Invalid notifier for consent ID or alternate FIP');
                
                // SOLUTION 1: Using custom HttpError
                throw new HttpError(
                    'Invalid notifier ID or alternate FI configuration', 
                    400, 
                    APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_alternateFi.code
                );
                
                // OR SOLUTION 2: Using specific InvalidNotifierError
                // throw new InvalidNotifierError(
                //     'Invalid notifier ID or alternate FI configuration',
                //     APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_alternateFi.code
                // );
            }
        }
        
        // Continue with success logic...
        return consentPairs;
        
    } catch (error) {
        // If it's already an HTTP error, re-throw it
        if (error.statusCode) {
            throw error;
        }
        
        // If getConsentArtefacts fails (e.g., consent not found), wrap it in 400 error
        if (error.message.includes('consent') || error.message.includes('not found')) {
            logger.error('Consent not found:', error.message);
            throw new HttpError(
                'Invalid consent ID provided', 
                400, 
                APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_ConsentId.code
            );
        }
        
        // For other unexpected errors, log and re-throw as 500
        logger.error('Unexpected error in consent handling:', error);
        throw error;
    }
}

// ERROR MIDDLEWARE - Add this to your Express app
function errorHandler(err, req, res, next) {
    // Handle custom HTTP errors
    if (err.statusCode) {
        return res.status(err.statusCode).json({
            error: {
                message: err.message,
                code: err.errorCode || 'VALIDATION_ERROR',
                statusCode: err.statusCode
            }
        });
    }
    
    // Handle validation errors specifically
    if (err instanceof ValidationError) {
        return res.status(400).json({
            error: {
                message: err.message,
                code: err.errorCode || 'VALIDATION_ERROR',
                statusCode: 400
            }
        });
    }
    
    // Default error handling for unhandled errors
    logger.error('Unhandled error:', err);
    res.status(500).json({
        error: {
            message: 'Internal server error',
            code: 'INTERNAL_SERVER_ERROR',
            statusCode: 500
        }
    });
}

// ALTERNATIVE SOLUTION: Modify getConsentArtefacts to handle not found cases
async function getConsentArtefacts(consentId) {
    try {
        // Your existing database/API call logic here
        const result = await yourDatabaseCall(consentId);
        
        // If no consent found, throw 400 error instead of returning null/undefined
        if (!result || !result.fiuConsentArtefact) {
            throw new HttpError(
                'Consent ID not found', 
                400, 
                APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_ConsentId.code
            );
        }
        
        return result;
    } catch (error) {
        // If database error indicates "not found", convert to 400
        if (error.code === 'NOT_FOUND' || error.message.includes('not found')) {
            throw new HttpError(
                'Invalid consent ID provided', 
                400, 
                APP_CONST.ERROR.INTERNAL_MAP.InvalidRequest_ConsentId.code
            );
        }
        throw error; // Re-throw other errors
    }
}

module.exports = {
    HttpError,
    ValidationError,
    ConsentNotFoundError,
    InvalidNotifierError,
    handleConsentRequest,
    errorHandler
};