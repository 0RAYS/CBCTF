package k8s

import (
	"context"

	kubeovnv1 "github.com/kubeovn/kube-ovn/pkg/apis/kubeovn/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

type CreateVPCOptions struct {
	Name   string
	Labels map[string]string
}

func CreateVPC(ctx context.Context, options CreateVPCOptions) (*kubeovnv1.Vpc, model.RetVal) {
	var (
		vpc *kubeovnv1.Vpc
		err error
	)
	vpc = &kubeovnv1.Vpc{
		Name:   options.Name,
		Labels: options.Labels,
		Spec:   kubeovnv1.VpcSpec{},
	}
	vpc, err = ovnClient.KubeovnV1().Vpcs().Create(ctx, vpc, metav1.CreateOptions{})
	if err != nil {
		log.Logger.Warningf("Failed to create VPC %s: %s", options.Name, err)
		return nil, model.FailRetVal(i18n.K8S.VPC.CreateError, "VPC", options.Name, err)
	}
	return vpc, model.SuccessRetVal()
}

func DeleteVPCCollection(ctx context.Context, labels map[string]string) model.RetVal {
	return deleteCollection("VPC", "VPCs", i18n.K8S.VPC.DeleteError, labels, func(options metav1.ListOptions) error {
		return ovnClient.KubeovnV1().Vpcs().DeleteCollection(ctx, metav1.DeleteOptions{}, options)
	})
}
