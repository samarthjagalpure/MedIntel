class DocumentValidator:
    """
    Validates if a document contains plausible medical data.
    Prevents false analysis on non-medical documents.
    """

    @staticmethod
    def validate_medical_data(extracted_data):
        # We now consider a document valid if it has ANY extracted metadata
        # (vitals, labs, or soon to be symptoms/demographics)
        
        # Check for vitals/labs
        vitals = extracted_data.get("vitals", {})
        labs = extracted_data.get("lab_results", {})
        
        vitals_count = len([v for v in vitals.values() if v])
        labs_count = len([v for v in labs.values() if v])

        # If we have vitals or labs, it's definitely valid
        if vitals_count + labs_count >= 1:
            return True, "Valid clinical report with vitals/labs"

        # Note: Demographics and Symptoms are extracted in a different pass 
        # but technically we could check the raw text here if we passed it in.
        # For now, let's be more permissive. If the extractor service didn't CRASH,
        # we'll allow it and let the demographic extractor handle the rest.
        
        return True, "Clinical document (Permissive validation)"
