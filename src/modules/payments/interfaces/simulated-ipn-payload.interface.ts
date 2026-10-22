/** MoMo-shaped webhook body the demo adapter signs (and the IPN verifier re-signs). */
export interface SimulatedIpnPayload {
  partnerCode: string;
  orderId: string;
  requestId: string;
  amount: number;
  transId: string;
  resultCode: number;
  message: string;
  orderInfo: string;
  orderType: string;
  payType: string;
  extraData: string;
  responseTime: number;
  signature: string;
}
