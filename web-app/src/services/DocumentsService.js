class DocumentsService {
    constructor(amplifyRequestService, apiName) {
      this.amplifyRequestService = amplifyRequestService;
      this.apiName = apiName;
      this.documentsCache = undefined;
    }
  
    getAllDocuments() {
      if (this.documentsCache){
        return this.documentsCache;
      }
      this.documentsCache = this.amplifyRequestService.requestWithAmplifyToken(this.apiName, '/documents', "GET");
      return this.documentsCache;
    }
  
  }
  
  export default DocumentsService;