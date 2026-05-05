sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel",
  "sap/m/Text",
  "sap/m/VBox",
  "sap/m/HBox",
  "sap/m/Label",
  "sap/m/MessageToast"
], function (Controller, JSONModel, Text, VBox, HBox, Label, MessageToast) {
  "use strict";

  // Agent base URL — update if agent runs on a different port during local dev
  var AGENT_BASE_URL = "/agent";

  return Controller.extend("sap.suppliereval.ui.controller.Detail", {

    onInit: function () {
      var oRouter = this.getOwnerComponent().getRouter();
      oRouter.getRoute("detail").attachPatternMatched(this._onDetailMatched, this);

      // JSON model for criteria table
      this.setModel(new JSONModel([]), "criteriaModel");
    },

    // -----------------------------------------------------------------------
    // Routing
    // -----------------------------------------------------------------------
    _onDetailMatched: function (oEvent) {
      var sSupplierID = decodeURIComponent(oEvent.getParameter("arguments").supplierID);
      var sMaterialID = decodeURIComponent(oEvent.getParameter("arguments").materialID);

      this._sSupplierID = sSupplierID;
      this._sMaterialID = sMaterialID;

      // Bind the page to the scorecard entity
      var sPath = "/SupplierScorecards(SupplierID='" + sSupplierID + "',MaterialID='" + sMaterialID + "')";
      this.getView().bindElement({
        path: sPath,
        parameters: { expand: "" },
        events: {
          dataReceived: this._onDataReceived.bind(this)
        }
      });

      // Load criteria for this supplier/material
      this._loadCriteria(sSupplierID, sMaterialID);

      // Clear chat history
      this.onClearChat();
    },

    _onDataReceived: function (oEvent) {
      var oData = oEvent.getParameter("data");
      if (!oData) {
        MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("scorecardNotFound"));
      }
    },

    // -----------------------------------------------------------------------
    // Criteria
    // -----------------------------------------------------------------------
    _loadCriteria: function (sSupplierID, sMaterialID) {
      var oModel    = this.getView().getModel();
      var sCritPath = "/ScorecardCriteria?$filter=SupplierID eq '" + sSupplierID + "' and MaterialID eq '" + sMaterialID + "'";

      oModel.read(sCritPath, {
        success: function (oData) {
          this.getView().getModel("criteriaModel").setData(oData.value || oData.results || []);
        }.bind(this),
        error: function () {
          this.getView().getModel("criteriaModel").setData([]);
        }.bind(this)
      });
    },

    // -----------------------------------------------------------------------
    // AI Assistant
    // -----------------------------------------------------------------------
    onAskAgent: function () {
      var oInput    = this.byId("questionInput");
      var sQuestion = oInput.getValue().trim();
      if (!sQuestion) return;

      this._addChatMessage("user", sQuestion);
      oInput.setValue("");

      this.byId("askButton").setEnabled(false);
      this.byId("agentBusy").setVisible(true);

      // Build context payload for the agent
      var oPayload = {
        message: sQuestion,
        context: {
          supplierID: this._sSupplierID,
          materialID: this._sMaterialID
        }
      };

      // POST to the AI agent A2A endpoint
      fetch(AGENT_BASE_URL + "/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(oPayload)
      })
      .then(function (oResponse) {
        if (!oResponse.ok) throw new Error("Agent returned HTTP " + oResponse.status);
        return oResponse.json();
      })
      .then(function (oData) {
        var sAnswer = (oData && (oData.answer || oData.message || oData.text || JSON.stringify(oData)));
        this._addChatMessage("agent", sAnswer);
      }.bind(this))
      .catch(function (oErr) {
        this._addChatMessage("agent", "Error: " + oErr.message);
      }.bind(this))
      .finally(function () {
        this.byId("askButton").setEnabled(true);
        this.byId("agentBusy").setVisible(false);
      }.bind(this));
    },

    onClearChat: function () {
      var oHistory = this.byId("chatHistory");
      oHistory.removeAllItems();
    },

    _addChatMessage: function (sRole, sText) {
      var oHistory = this.byId("chatHistory");
      var bIsUser  = sRole === "user";

      var oLabel = new Label({
        text: bIsUser ? "You" : "AI Assistant",
        design: "Bold"
      });
      var oText = new Text({ text: sText });

      var oBox = new VBox({
        items: [oLabel, oText],
        class: bIsUser
          ? "sapUiSmallMarginBottom sapUiSmallMarginBeginEnd"
          : "sapUiSmallMarginBottom sapUiSmallMarginBeginEnd"
      });

      oHistory.addItem(oBox);
    },

    // -----------------------------------------------------------------------
    // Navigation
    // -----------------------------------------------------------------------
    onNavBack: function () {
      var oHistory = sap.ui.core.routing.History.getInstance();
      var sPreviousHash = oHistory.getPreviousHash();

      if (sPreviousHash !== undefined) {
        window.history.go(-1);
      } else {
        this.getOwnerComponent().getRouter().navTo("main", {}, true);
      }
    },

    // -----------------------------------------------------------------------
    // Formatters
    // -----------------------------------------------------------------------
    formatRatingState: function (sRating) {
      switch (sRating) {
        case "Recommended":     return "Success";
        case "Caution":         return "Warning";
        case "Not Recommended": return "Error";
        default:                return "None";
      }
    },

    formatRatingIcon: function (sRating) {
      switch (sRating) {
        case "Recommended":     return "sap-icon://accept";
        case "Caution":         return "sap-icon://warning";
        case "Not Recommended": return "sap-icon://decline";
        default:                return "sap-icon://question-mark";
      }
    },

    formatRatingIconColor: function (sRating) {
      switch (sRating) {
        case "Recommended":     return "#107E3E";   // sap_horizon green
        case "Caution":         return "#E9730C";   // sap_horizon orange
        case "Not Recommended": return "#BB0000";   // sap_horizon red
        default:                return "Default";
      }
    },

    formatRatingMessageType: function (sRating) {
      switch (sRating) {
        case "Recommended":     return "Success";
        case "Caution":         return "Warning";
        case "Not Recommended": return "Error";
        default:                return "Information";
      }
    },

    // Generic KPI color based on value
    formatKpiColor: function (nScore) {
      if (nScore == null) return "Default";
      if (nScore >= 75)   return "#107E3E";
      if (nScore >= 50)   return "#E9730C";
      return "#BB0000";
    },

    formatDeliveryState: function (nScore) { return this._scoreToState(nScore, 75, 50); },
    formatQualityState:  function (nScore) { return this._scoreToState(nScore, 70, 50); },
    formatPriceState:    function (nScore) { return this._scoreToState(nScore, 60, 40); },

    formatQualityColor:  function (nScore) { return this.formatKpiColor(nScore >= 70 ? nScore : nScore < 70 ? (nScore >= 50 ? 60 : 30) : 80); },
    formatPriceColor:    function (nScore) { return this.formatKpiColor(nScore >= 60 ? nScore : nScore < 60 ? (nScore >= 40 ? 60 : 30) : 80); },

    _scoreToState: function (nScore, nGoodThreshold, nWarnThreshold) {
      if (nScore == null) return "None";
      if (nScore >= nGoodThreshold) return "Success";
      if (nScore >= nWarnThreshold) return "Warning";
      return "Error";
    }

  });
});
